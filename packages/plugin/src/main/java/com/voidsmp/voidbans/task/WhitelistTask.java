package com.voidsmp.voidbans.task;

import com.voidsmp.voidbans.VoidBansPlugin;
import com.voidsmp.voidbans.db.Database;
import com.voidsmp.voidbans.message.MessageTemplate;
import net.kyori.adventure.text.serializer.legacy.LegacyComponentSerializer;
import org.bukkit.OfflinePlayer;
import org.bukkit.Server;
import org.bukkit.entity.Player;
import org.bukkit.scheduler.BukkitRunnable;

import java.lang.reflect.Method;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Keeps the server's own whitelist and the site's Whitelist page in step.
 *
 * <p>The server's whitelist stays the thing that decides who gets in, so it still
 * works if the site or database is down, and /whitelist in game still works.
 * A change made on the site is a row with no appliedAt: this applies it and
 * stamps it. Every half minute the server's list is copied back, which picks up
 * changes made in game and the entries that were there before the site was.
 */
public final class WhitelistTask extends BukkitRunnable {

    /** Runs are two seconds apart, so the server's list is copied back every 30 seconds. */
    private static final int MIRROR_EVERY = 15;

    private record Change(UUID uuid, String username, boolean whitelisted, int revision) {}

    private record Result(Change change, boolean whitelisted, String error) {}

    private record Snapshot(boolean on, List<Entry> entries) {}

    private record Entry(UUID uuid, String username) {}

    private final VoidBansPlugin plugin;
    private final Database db;
    private final MessageTemplate messages;
    private final AtomicBoolean busy = new AtomicBoolean();

    private int sinceMirror = MIRROR_EVERY;
    private boolean failing;

    public WhitelistTask(VoidBansPlugin plugin, Database db, MessageTemplate messages) {
        this.plugin = plugin;
        this.db = db;
        this.messages = messages;
    }

    @Override
    public void run() {
        // A slow database must not let two runs work on the same rows.
        if (!busy.compareAndSet(false, true)) return;
        try {
            sinceMirror++;
            List<Change> pending = readPending();
            if (!pending.isEmpty()) {
                write(onMainThread(() -> apply(pending)));
            } else if (sinceMirror >= MIRROR_EVERY) {
                mirror(onMainThread(this::snapshot));
                sinceMirror = 0;
            }
            if (failing) {
                failing = false;
                plugin.getLogger().info("Whitelist is in step with the site again.");
            }
        } catch (SQLException | ExecutionException | TimeoutException e) {
            // Log once, not every two seconds. Nothing is lost: pending rows stay pending.
            if (!failing) {
                failing = true;
                plugin.getLogger().warning("Couldn't sync the whitelist with the site: " + e.getMessage());
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } finally {
            busy.set(false);
        }
    }

    private <T> T onMainThread(java.util.concurrent.Callable<T> work)
            throws InterruptedException, ExecutionException, TimeoutException {
        return plugin.getServer().getScheduler().callSyncMethod(plugin, work).get(20, TimeUnit.SECONDS);
    }

    private List<Change> readPending() throws SQLException {
        List<Change> pending = new ArrayList<>();
        String sql = "SELECT playerUuid, username, whitelisted, revision FROM whitelist WHERE appliedAt IS NULL ORDER BY changedAt LIMIT 50";
        try (var conn = db.getConnection(); PreparedStatement ps = conn.prepareStatement(sql); ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                pending.add(new Change(
                        UUID.fromString(rs.getString("playerUuid")),
                        rs.getString("username"),
                        rs.getBoolean("whitelisted"),
                        rs.getInt("revision")));
            }
        }
        return pending;
    }

    /** Main thread only. */
    private List<Result> apply(List<Change> changes) {
        Server server = plugin.getServer();
        List<Result> results = new ArrayList<>();
        for (Change change : changes) {
            String error = null;
            try {
                OfflinePlayer known = server.getOfflinePlayer(change.uuid());
                if (change.whitelisted()) {
                    boolean named = known.getName() != null && !known.getName().isEmpty();
                    OfflinePlayer target = named ? known : withName(server, change.uuid(), change.username());
                    if (target == null) error = "This server version can't add a player who has never joined.";
                    else target.setWhitelisted(true);
                } else {
                    known.setWhitelisted(false);
                    kickIfOnline(server, change.uuid());
                }
            } catch (RuntimeException | ReflectiveOperationException e) {
                plugin.getLogger().warning("Couldn't change the whitelist for " + change.uuid() + ": " + e);
                error = "The server couldn't make this change. Its console has the details.";
            }
            boolean actual = server.getOfflinePlayer(change.uuid()).isWhitelisted();
            if (error == null && actual != change.whitelisted()) error = "The server didn't keep this change.";
            if (error == null) {
                plugin.getLogger().info((actual ? "Whitelisted " : "Removed from the whitelist: ") + change.username() + " (from the site).");
            }
            results.add(new Result(change, actual, error));
        }
        return results;
    }

    /**
     * The API can only name a player the server has already seen, and an entry
     * without a name can't be removed with /whitelist. This asks the server for
     * the player by UUID and name together, without looking anything up online,
     * which works for Bedrock players too.
     */
    private static OfflinePlayer withName(Server server, UUID uuid, String username) throws ReflectiveOperationException {
        // NameAndId from 1.21.9, GameProfile before it.
        for (String type : new String[] {"net.minecraft.server.players.NameAndId", "com.mojang.authlib.GameProfile"}) {
            try {
                Class<?> profileType = Class.forName(type, true, server.getClass().getClassLoader());
                Method lookup = server.getClass().getMethod("getOfflinePlayer", profileType);
                Object profile = profileType.getConstructor(UUID.class, String.class).newInstance(uuid, username);
                return (OfflinePlayer) lookup.invoke(server, profile);
            } catch (ClassNotFoundException | NoSuchMethodException ignored) {
                // Not this version's way of doing it.
            }
        }
        return null;
    }

    private void kickIfOnline(Server server, UUID uuid) {
        Player player = server.getPlayer(uuid);
        // With the whitelist off everyone may play, and operators always may.
        if (player == null || !server.hasWhitelist() || player.isOp()) return;
        String message = messages.render("whitelist-removed", null, null, null);
        player.kick(LegacyComponentSerializer.legacySection().deserialize(message));
    }

    /** Main thread only. */
    private Snapshot snapshot() {
        List<Entry> entries = new ArrayList<>();
        for (OfflinePlayer player : plugin.getServer().getWhitelistedPlayers()) {
            entries.add(new Entry(player.getUniqueId(), player.getName() == null ? "" : player.getName()));
        }
        return new Snapshot(plugin.getServer().hasWhitelist(), entries);
    }

    private void write(List<Result> results) throws SQLException {
        // The revision check leaves a newer change from the site waiting its turn.
        String sql = "UPDATE whitelist SET appliedAt = NOW(3), whitelisted = ?, error = ? WHERE playerUuid = ? AND revision = ?";
        try (var conn = db.getConnection(); PreparedStatement ps = conn.prepareStatement(sql)) {
            for (Result result : results) {
                ps.setBoolean(1, result.whitelisted());
                ps.setString(2, result.error());
                ps.setString(3, result.change().uuid().toString());
                ps.setInt(4, result.change().revision());
                ps.addBatch();
            }
            ps.executeBatch();
        }
    }

    private void mirror(Snapshot snapshot) throws SQLException {
        try (var conn = db.getConnection()) {
            addOnServer(conn, snapshot.entries());
            clearRemoved(conn, snapshot.entries());
            try (PreparedStatement ps = conn.prepareStatement("UPDATE plugin_instances SET whitelistEnabled = ? WHERE serverId = ?")) {
                ps.setBoolean(1, snapshot.on());
                ps.setString(2, plugin.getConfig().getString("server-id", "default"));
                ps.executeUpdate();
            }
        }
    }

    private void addOnServer(Connection conn, List<Entry> entries) throws SQLException {
        // Assignments run left to right, so whitelisted is changed last: the ones before it read the old value.
        String sql = """
            INSERT INTO whitelist (playerUuid, username, whitelisted, revision, changedAt, appliedAt)
            VALUES (?, ?, TRUE, 1, NOW(3), NOW(3))
            ON DUPLICATE KEY UPDATE
                changedBy = IF(appliedAt IS NOT NULL AND NOT whitelisted, NULL, changedBy),
                changedAt = IF(appliedAt IS NOT NULL AND NOT whitelisted, NOW(3), changedAt),
                error = IF(appliedAt IS NOT NULL, NULL, error),
                username = IF(VALUES(username) <> '', VALUES(username), username),
                whitelisted = IF(appliedAt IS NOT NULL, TRUE, whitelisted)
            """;
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            for (Entry entry : entries) {
                ps.setString(1, entry.uuid().toString());
                ps.setString(2, entry.username());
                ps.addBatch();
            }
            ps.executeBatch();
        }
    }

    private void clearRemoved(Connection conn, List<Entry> entries) throws SQLException {
        var onServer = entries.stream().map(e -> e.uuid().toString()).collect(java.util.stream.Collectors.toSet());
        String select = "SELECT playerUuid, revision FROM whitelist WHERE whitelisted = TRUE AND appliedAt IS NOT NULL";
        String update = "UPDATE whitelist SET whitelisted = FALSE, changedBy = NULL, changedAt = NOW(3), error = NULL "
                + "WHERE playerUuid = ? AND revision = ? AND appliedAt IS NOT NULL";
        try (PreparedStatement read = conn.prepareStatement(select); ResultSet rs = read.executeQuery();
             PreparedStatement write = conn.prepareStatement(update)) {
            while (rs.next()) {
                String uuid = rs.getString("playerUuid");
                if (onServer.contains(uuid)) continue;
                write.setString(1, uuid);
                write.setInt(2, rs.getInt("revision"));
                write.addBatch();
            }
            write.executeBatch();
        }
    }
}
