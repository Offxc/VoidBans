package com.voidsmp.voidbans;

import com.voidsmp.voidbans.db.Database;
import com.voidsmp.voidbans.db.SessionCloser;
import com.voidsmp.voidbans.command.PunishmentCommand;
import com.voidsmp.voidbans.integration.VulcanIntegration;
import com.voidsmp.voidbans.listener.ChatListener;
import com.voidsmp.voidbans.listener.SessionListener;
import com.voidsmp.voidbans.message.MessageTemplate;
import com.voidsmp.voidbans.staff.StaffService;
import com.voidsmp.voidbans.task.HeartbeatTask;
import com.voidsmp.voidbans.task.IntegrationSettingsPollTask;
import com.voidsmp.voidbans.state.Lockdown;
import com.voidsmp.voidbans.state.MuteCache;
import com.voidsmp.voidbans.task.PunishmentDeliveryTask;
import com.voidsmp.voidbans.task.StatePollTask;
import com.voidsmp.voidbans.task.StaffAlertTask;
import com.voidsmp.voidbans.task.WhitelistTask;
import org.bukkit.plugin.java.JavaPlugin;

public final class VoidBansPlugin extends JavaPlugin {

    private Database database;
    private StaffService staff;
    private MessageTemplate messages;
    private StaffAlertTask staffAlertTask;
    private VulcanIntegration vulcanIntegration;
    private IntegrationSettingsPollTask integrationSettingsPollTask;
    private HeartbeatTask heartbeatTask;
    private PunishmentDeliveryTask deliveryTask;
    private StatePollTask statePollTask;
    private WhitelistTask whitelistTask;
    private final Lockdown lockdown = new Lockdown();
    private final MuteCache mutes = new MuteCache();

    @Override
    public void onEnable() {
        saveDefaultConfig();

        this.database = new Database(getConfig(), getLogger());
        this.messages = new MessageTemplate(this);

        // Heal sessions a previous run left open. Has to happen before the
        // first heartbeat below overwrites the last-seen time it relies on.
        try (var conn = database.getConnection()) {
            SessionCloser.reconcileAfterRestart(conn, getConfig().getString("server-id", "default"));
        } catch (java.sql.SQLException e) {
            getLogger().warning("Failed to close sessions left open by the last run: " + e.getMessage());
        }
        // Read before anyone can join, so a lockdown that was on when the server
        // stopped is still on when it comes back.
        try (var conn = database.getConnection()) {
            lockdown.refresh(conn);
            if (lockdown.enabled()) getLogger().info("Lockdown is on. Only staff can join.");
        } catch (java.sql.SQLException e) {
            getLogger().warning("Couldn't read the lockdown state: " + e.getMessage());
        }

        this.vulcanIntegration = new VulcanIntegration(this, database);

        SessionListener sessionListener = new SessionListener(this, database, messages, vulcanIntegration, lockdown, mutes);
        getServer().getPluginManager().registerEvents(sessionListener, this);
        // Anyone already connected (the plugin was loaded while the server was running).
        for (org.bukkit.entity.Player online : getServer().getOnlinePlayers()) sessionListener.trackExisting(online);
        getServer().getPluginManager().registerEvents(
                new ChatListener(this, messages, mutes), this);

        this.staff = new StaffService(this, database, messages, mutes);
        PunishmentCommand punishmentCommand = new PunishmentCommand(this, database, messages);
        for (String name : java.util.List.of("vban", "vmute", "vkick", "vwarn", "vunban", "vunmute", "vhistory", "voidbans")) {
            var command = getCommand(name);
            command.setExecutor(punishmentCommand);
            command.setTabCompleter(punishmentCommand);
        }

        if (getConfig().getBoolean("staff-alerts.enabled", true)) {
            long intervalTicks = getConfig().getLong("staff-alerts.poll-interval-seconds", 5) * 20L;
            this.staffAlertTask = new StaffAlertTask(this, database, messages);
            staffAlertTask.runTaskTimerAsynchronously(this, intervalTicks, intervalTicks);
        }

        // 20s is frequent enough that toggling an integration in the
        // dashboard feels responsive, without polling so often it's
        // meaningfully more DB load than the staff-alert poll above.
        this.integrationSettingsPollTask = new IntegrationSettingsPollTask(this, database, vulcanIntegration);
        integrationSettingsPollTask.runTaskTimerAsynchronously(this, 0L, 20L * 20L);

        // Kicks and bans issued from the site, applied to players already online.
        this.deliveryTask = new PunishmentDeliveryTask(this, database, messages);
        deliveryTask.runTaskTimerAsynchronously(this, 40L, 40L);

        // First beat right away so Settings > Plugin connection shows this
        // server as soon as it starts, then every 30s.
        this.statePollTask = new StatePollTask(this, database, messages, lockdown, mutes);
        statePollTask.runTaskTimerAsynchronously(this, 40L, 40L);

        this.heartbeatTask = new HeartbeatTask(this, database);
        heartbeatTask.runTaskTimerAsynchronously(this, 0L, 30L * 20L);

        // Whitelist changes from the site, and the server's list copied back to it.
        if (getConfig().getBoolean("whitelist.sync", true)) {
            this.whitelistTask = new WhitelistTask(this, database, messages);
            whitelistTask.runTaskTimerAsynchronously(this, 60L, 40L);
        }

        getLogger().info("VoidBans v" + getDescription().getVersion() + " enabled, site-url: " + getConfig().getString("site-url"));
    }

    @Override
    public void onDisable() {
        if (staffAlertTask != null) {
            staffAlertTask.cancel();
        }
        if (integrationSettingsPollTask != null) {
            integrationSettingsPollTask.cancel();
        }
        if (heartbeatTask != null) {
            heartbeatTask.cancel();
        }
        if (deliveryTask != null) {
            deliveryTask.cancel();
        }
        if (statePollTask != null) {
            statePollTask.cancel();
        }
        if (whitelistTask != null) {
            whitelistTask.cancel();
        }
        if (database != null) {
            // Players still online as the server stops never fire a quit
            // event this plugin can act on, so close their sessions here.
            String serverId = getConfig().getString("server-id", "default");
            try (var conn = database.getConnection()) {
                for (org.bukkit.entity.Player p : getServer().getOnlinePlayers()) {
                    String uuid = p.getUniqueId().toString();
                    SessionCloser.closeOnQuit(conn, uuid, serverId);
                    try (var ps = conn.prepareStatement("UPDATE players SET isOnline = FALSE, lastLogout = NOW() WHERE uuid = ?")) {
                        ps.setString(1, uuid);
                        ps.executeUpdate();
                    }
                }
            } catch (java.sql.SQLException e) {
                getLogger().warning("Failed to close sessions on shutdown: " + e.getMessage());
            }
            database.close();
        }
    }

    /** Punishing as the website does it, for the commands here and for staff menus in other plugins. */
    public StaffService staff() {
        return staff;
    }

    public Database database() {
        return database;
    }

    public MessageTemplate messages() {
        return messages;
    }

    public VulcanIntegration vulcanIntegration() {
        return vulcanIntegration;
    }
}
