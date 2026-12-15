<?php
// PDO wrapper + portable schema (MySQL/MariaDB InnoDB utf8mb4, and SQLite for local dev).
declare(strict_types=1);

final class Db
{
    public PDO $pdo;
    public string $driver;   // 'mysql' | 'sqlite'
    public string $prefix;

    public function __construct(array $cfg)
    {
        $this->pdo = new PDO((string)$cfg['db_dsn'], $cfg['db_user'] ?? null, $cfg['db_pass'] ?? null, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_TIMEOUT => 5,
        ]);
        $this->driver = (string)$this->pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
        $this->prefix = (string)$cfg['table_prefix'];
        if ($this->driver === 'sqlite') {
            $this->pdo->exec('PRAGMA busy_timeout = 5000');
            $this->pdo->exec('PRAGMA foreign_keys = ON');
        } elseif ($this->driver === 'mysql') {
            $this->pdo->exec("SET NAMES utf8mb4");
        } else {
            throw new RuntimeException('Unsupported PDO driver: ' . $this->driver);
        }
    }

    /** Prefixed table name. */
    public function t(string $name): string
    {
        return $this->prefix . $name;
    }

    public function run(string $sql, array $params = []): PDOStatement
    {
        $st = $this->pdo->prepare($sql);
        $st->execute($params);
        return $st;
    }

    public function one(string $sql, array $params = []): ?array
    {
        $row = $this->run($sql, $params)->fetch();
        return $row === false ? null : $row;
    }

    public function all(string $sql, array $params = []): array
    {
        return $this->run($sql, $params)->fetchAll();
    }

    /**
     * Runs $fn inside a write transaction. SQLite: BEGIN IMMEDIATE (takes the write lock up
     * front, so read-modify-write of a user row is serialized). MySQL: normal InnoDB
     * transaction; use lockUser() (SELECT ... FOR UPDATE) for row locks.
     */
    public function tx(callable $fn)
    {
        if ($this->driver === 'sqlite') $this->pdo->exec('BEGIN IMMEDIATE');
        else $this->pdo->beginTransaction();
        try {
            $r = $fn($this);
            if ($this->driver === 'sqlite') $this->pdo->exec('COMMIT');
            else $this->pdo->commit();
            return $r;
        } catch (Throwable $e) {
            try {
                if ($this->driver === 'sqlite') $this->pdo->exec('ROLLBACK');
                elseif ($this->pdo->inTransaction()) $this->pdo->rollBack();
            } catch (Throwable) {
            }
            throw $e;
        }
    }

    /** Fetch a user row with a row lock (call inside tx()). */
    public function lockUser(int $id): ?array
    {
        $sql = 'SELECT * FROM ' . $this->t('users') . ' WHERE id = ?';
        if ($this->driver === 'mysql') $sql .= ' FOR UPDATE';
        return $this->one($sql, [$id]);
    }

    /** Ledger entry for every coin change (audit trail). */
    public function ledger(int $userId, int $delta, string $reason, ?string $ref, int $balanceAfter): void
    {
        $this->run('INSERT INTO ' . $this->t('coin_ledger') . ' (user_id, delta, reason, ref, balance_after, ts) VALUES (?,?,?,?,?,?)',
            [$userId, $delta, $reason, $ref, $balanceAfter, time()]);
    }

    /** Returns false if $ref was already processed (idempotency), true if newly claimed. Call inside tx(). */
    public function claimRef(string $ref): bool
    {
        if ($this->one('SELECT ref FROM ' . $this->t('processed_results') . ' WHERE ref = ?', [$ref])) return false;
        $this->run('INSERT INTO ' . $this->t('processed_results') . ' (ref, ts) VALUES (?, ?)', [$ref, time()]);
        return true;
    }

    /** CREATE TABLE statements for the current driver. */
    public function schema(): array
    {
        $my = $this->driver === 'mysql';
        $pk = $my ? 'INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
        $big = $my ? 'BIGINT' : 'INTEGER';
        $int = $my ? 'INT' : 'INTEGER';
        $uid = $my ? 'INT UNSIGNED' : 'INTEGER';
        $text = $my ? 'MEDIUMTEXT' : 'TEXT';
        $tail = $my ? ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci' : '';
        $u = $this->t('users');
        $s = $this->t('sessions');
        $la = $this->t('login_attempts');
        $cl = $this->t('coin_ledger');
        $pr = $this->t('processed_results');
        return [
            "CREATE TABLE IF NOT EXISTS $u (
                id $pk,
                username VARCHAR(16) NOT NULL,
                pass_hash VARCHAR(255) NOT NULL,
                created_at $big NOT NULL,
                coins $big NOT NULL DEFAULT 0,
                stats $text NOT NULL,
                owned $text NOT NULL,
                equipped $text NOT NULL,
                best_day $int NOT NULL DEFAULT 0,
                total_earnings $big NOT NULL DEFAULT 0,
                best_day_verified $int NOT NULL DEFAULT 0,
                total_earnings_verified $big NOT NULL DEFAULT 0,
                days_played $int NOT NULL DEFAULT 0,
                guest_imported $int NOT NULL DEFAULT 0,
                last_solo_at $big NOT NULL DEFAULT 0,
                CONSTRAINT {$u}_username_uq UNIQUE (username)
            )$tail",
            "CREATE TABLE IF NOT EXISTS $s (
                token_hash CHAR(64) NOT NULL PRIMARY KEY,
                user_id $uid NOT NULL,
                created $big NOT NULL,
                expires $big NOT NULL,
                ip VARCHAR(45) NOT NULL DEFAULT '',
                CONSTRAINT {$s}_user_fk FOREIGN KEY (user_id) REFERENCES $u(id) ON DELETE CASCADE
            )$tail",
            "CREATE TABLE IF NOT EXISTS $la (
                id $pk,
                ip VARCHAR(45) NOT NULL,
                kind VARCHAR(16) NOT NULL,
                ts $big NOT NULL
            )$tail",
            "CREATE TABLE IF NOT EXISTS $cl (
                id $pk,
                user_id $uid NOT NULL,
                delta $int NOT NULL,
                reason VARCHAR(32) NOT NULL,
                ref VARCHAR(128) NULL,
                balance_after $big NOT NULL,
                ts $big NOT NULL,
                CONSTRAINT {$cl}_user_fk FOREIGN KEY (user_id) REFERENCES $u(id) ON DELETE CASCADE
            )$tail",
            "CREATE TABLE IF NOT EXISTS $pr (
                ref VARCHAR(160) NOT NULL PRIMARY KEY,
                ts $big NOT NULL
            )$tail",
            "CREATE INDEX {$s}_user_idx ON $s (user_id)",
            "CREATE INDEX {$s}_exp_idx ON $s (expires)",
            "CREATE INDEX {$la}_ip_idx ON $la (ip, kind, ts)",
            "CREATE INDEX {$cl}_user_idx ON $cl (user_id, reason, ts)",
            "CREATE INDEX {$u}_best_idx ON $u (best_day)",
            "CREATE INDEX {$u}_total_idx ON $u (total_earnings)",
            "CREATE INDEX {$u}_bestv_idx ON $u (best_day_verified)",
            "CREATE INDEX {$u}_totalv_idx ON $u (total_earnings_verified)",
        ];
    }

    /** Creates all tables/indexes; safe to re-run (existing objects are skipped). Returns log lines. */
    public function install(): array
    {
        $log = [];
        foreach ($this->schema() as $sql) {
            $name = preg_match('/(TABLE IF NOT EXISTS|INDEX)\s+(\S+)/', $sql, $m) ? $m[2] : '?';
            try {
                $this->pdo->exec($sql);
                $log[] = "ok   $name";
            } catch (PDOException $e) {
                // MySQL has no CREATE INDEX IF NOT EXISTS; "duplicate key name" (1061) means it exists.
                $dup = str_contains($e->getMessage(), '1061') || stripos($e->getMessage(), 'already exists') !== false;
                if (!$dup) throw $e;
                $log[] = "skip $name (exists)";
            }
        }
        return $log;
    }
}
