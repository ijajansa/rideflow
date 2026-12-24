<?php
namespace App\Console\Commands;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;
use Symfony\Component\Process\Process;

/**
 * Database backup to storage/app/backups (timestamped).
 * MySQL/MariaDB via mysqldump (password passed via MYSQL_PWD, never on the
 * command line); SQLite via file copy. Schedule it daily + copy off-server.
 */
class BackupCommand extends Command {
    protected $signature = 'rideflow:backup {--path= : Directory to write the backup into}';
    protected $description = 'Back up the database to storage/app/backups (mysqldump / SQLite copy)';

    public function handle(): int {
        $dir = $this->option('path') ?: storage_path('app/backups');
        File::ensureDirectoryExists($dir);
        $stamp = now()->format('Ymd-His');
        $driver = config('database.default');

        if ($driver === 'sqlite') {
            $source = config('database.connections.sqlite.database');
            $target = $dir.'/rideflow-'.$stamp.'.sqlite';
            if ($source === ':memory:') {
                // In-memory DB: write a SQL dump (VACUUM cannot run in a transaction).
                $target = $dir.'/rideflow-'.$stamp.'.sql';
                File::put($target, $this->sqliteDump());
            } elseif (!File::exists($source)) {
                $this->error('SQLite database file not found: '.$source);
                return self::FAILURE;
            } else {
                File::copy($source, $target);
            }
            $this->info('Backup written: '.$target.' ('.number_format(File::size($target) / 1024, 1).' KB)');
            return self::SUCCESS;
        }

        $cfg = config('database.connections.'.$driver);
        $target = $dir.'/rideflow-'.$stamp.'.sql';
        $process = new Process([
            'mysqldump', '--single-transaction', '--routines',
            '-h', (string) $cfg['host'], '-P', (string) ($cfg['port'] ?? 3306),
            '-u', (string) $cfg['username'], (string) $cfg['database'],
        ], null, ['MYSQL_PWD' => (string) ($cfg['password'] ?? '')], null, 600);
        $process->run();
        if (!$process->isSuccessful()) {
            $this->error('mysqldump failed: '.trim($process->getErrorOutput() ?: $process->getOutput()));
            $this->line('Is mysqldump installed and the DB user allowed to dump? See docs/DEPLOYMENT.md.');
            return self::FAILURE;
        }
        File::put($target, $process->getOutput());
        $this->info('Backup written: '.$target.' ('.number_format(File::size($target) / 1024, 1).' KB)');
        $this->line('Copy backups off-server regularly — a backup on the same disk is not a backup.');
        return self::SUCCESS;
    }

    /** Plain SQL dump of a SQLite database (schema + rows). */
    private function sqliteDump(): string {
        $pdo = \Illuminate\Support\Facades\DB::connection()->getPdo();
        $out = "-- RideFlow SQLite backup ".now()->toDateTimeString()."\nBEGIN TRANSACTION;\n";
        $tables = $pdo->query("SELECT name, sql FROM sqlite_master WHERE type = 'table' AND sql IS NOT NULL AND name NOT LIKE 'sqlite_%'")
            ->fetchAll(\PDO::FETCH_ASSOC);
        foreach ($tables as $table) {
            $out .= $table['sql'].";\n";
            if ($table['name'] === 'migrations') continue;
            $rows = $pdo->query('SELECT * FROM "'.$table['name'].'"')->fetchAll(\PDO::FETCH_ASSOC);
            foreach ($rows as $row) {
                $cols = implode(',', array_map(fn($c) => '"'.$c.'"', array_keys($row)));
                $vals = implode(',', array_map(fn($v) => $v === null ? 'NULL' : $pdo->quote((string) $v), array_values($row)));
                $out .= 'INSERT INTO "'.$table['name'].'" ('.$cols.') VALUES ('.$vals.");\n";
            }
        }
        return $out."COMMIT;\n";
    }
}
