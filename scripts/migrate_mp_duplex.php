<?php
/**
 * 幂等执行小程序 × CRM 双向打通迁移（2026-12-31）
 * 用法：php migrate_mp_duplex.php [--dry-run]
 */
$dry = in_array('--dry-run', $argv ?? [], true);
$envFile = '/www/wwwroot/crm_changyiwangluo_asia/niucloud/.env';
$c = [];
foreach (file($envFile) as $l) {
    $l = trim($l);
    if ($l === '' || $l[0] === '#' || strpos($l, '=') === false) continue;
    $p = explode('=', $l, 2);
    $c[trim($p[0])] = trim(trim($p[1]), "\"'");
}
$db = new mysqli('localhost', $c['USERNAME'], $c['PASSWORD'], $c['DATABASE'], (int)$c['HOSTPORT']);
$db->set_charset('utf8mb4');
if ($db->connect_error) { fwrite(STDERR, "connect error: " . $db->connect_error . "\n"); exit(1); }

function col_exists(mysqli $db, string $table, string $col): bool {
    $r = $db->query("SHOW COLUMNS FROM `$table` LIKE '" . $db->real_escape_string($col) . "'");
    return $r && $r->num_rows > 0;
}
function idx_exists(mysqli $db, string $table, string $idx): bool {
    $r = $db->query("SHOW INDEX FROM `$table` WHERE Key_name='" . $db->real_escape_string($idx) . "'");
    return $r && $r->num_rows > 0;
}

$alters = [
    'zz_crm_mp_parent_bind' => [
        'bind_type'    => "ADD COLUMN `bind_type` varchar(16) NOT NULL DEFAULT 'admin' AFTER `bind_code`",
        'audit_status' => "ADD COLUMN `audit_status` tinyint NOT NULL DEFAULT 1 AFTER `bind_type`",
        'mobile_hash'  => "ADD COLUMN `mobile_hash` char(64) DEFAULT NULL AFTER `audit_status`",
        'relation'     => "ADD COLUMN `relation` varchar(16) DEFAULT NULL AFTER `mobile_hash`",
        'audit_by'     => "ADD COLUMN `audit_by` int NOT NULL DEFAULT 0 AFTER `relation`",
        'audit_time'   => "ADD COLUMN `audit_time` int NOT NULL DEFAULT 0 AFTER `audit_by`",
        'revoke_time'  => "ADD COLUMN `revoke_time` int NOT NULL DEFAULT 0 AFTER `audit_time`",
        'audit_remark' => "ADD COLUMN `audit_remark` varchar(128) DEFAULT NULL AFTER `revoke_time`",
    ],
];

$tables = [
'zz_crm_mp_staff_bind' => "CREATE TABLE IF NOT EXISTS `zz_crm_mp_staff_bind` (
  `id` int unsigned NOT NULL AUTO_INCREMENT, `site_id` int NOT NULL DEFAULT 100000,
  `openid` varchar(64) NOT NULL, `unionid` varchar(64) DEFAULT NULL,
  `member_id` int NOT NULL DEFAULT 0, `staff_id` int NOT NULL DEFAULT 0,
  `role` varchar(16) NOT NULL DEFAULT 'staff', `status` tinyint NOT NULL DEFAULT 1,
  `remark` varchar(128) DEFAULT NULL, `create_time` int NOT NULL DEFAULT 0, `update_time` int NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`), UNIQUE KEY `uk_site_openid` (`site_id`,`openid`), KEY `idx_staff` (`staff_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='小程序员工openid绑定'",
'zz_crm_mp_invite_code' => "CREATE TABLE IF NOT EXISTS `zz_crm_mp_invite_code` (
  `id` int unsigned NOT NULL AUTO_INCREMENT, `site_id` int NOT NULL DEFAULT 100000,
  `code` varchar(32) NOT NULL, `staff_id` int NOT NULL DEFAULT 0, `member_id` int NOT NULL DEFAULT 0,
  `student_id` int NOT NULL DEFAULT 0, `expire_time` int NOT NULL DEFAULT 0,
  `used_openid` varchar(64) DEFAULT NULL, `used_time` int NOT NULL DEFAULT 0,
  `status` tinyint NOT NULL DEFAULT 0, `create_time` int NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`), UNIQUE KEY `uk_code` (`code`), KEY `idx_student` (`student_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='小程序家长绑定邀请码'",
'zz_crm_mp_sms_code' => "CREATE TABLE IF NOT EXISTS `zz_crm_mp_sms_code` (
  `id` int unsigned NOT NULL AUTO_INCREMENT, `site_id` int NOT NULL DEFAULT 100000,
  `mobile_hash` char(64) NOT NULL, `code_hash` char(64) NOT NULL,
  `scene` varchar(16) NOT NULL DEFAULT 'bind', `expire_time` int NOT NULL DEFAULT 0,
  `used` tinyint NOT NULL DEFAULT 0, `ip` varchar(64) DEFAULT NULL, `create_time` int NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`), KEY `idx_mobile_scene` (`mobile_hash`,`scene`,`create_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='小程序短信验证码(哈希)'",
'zz_crm_mp_parent_feedback' => "CREATE TABLE IF NOT EXISTS `zz_crm_mp_parent_feedback` (
  `id` int unsigned NOT NULL AUTO_INCREMENT, `site_id` int NOT NULL DEFAULT 100000,
  `openid` varchar(64) NOT NULL, `student_id` int NOT NULL DEFAULT 0,
  `content` text, `contact` varchar(64) DEFAULT NULL, `status` tinyint NOT NULL DEFAULT 0,
  `create_time` int NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`), KEY `idx_student` (`student_id`), KEY `idx_openid` (`openid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='小程序家长反馈/预约'",
'zz_crm_mp_batch_backup' => "CREATE TABLE IF NOT EXISTS `zz_crm_mp_batch_backup` (
  `id` int unsigned NOT NULL AUTO_INCREMENT, `site_id` int NOT NULL DEFAULT 100000,
  `openid` varchar(64) NOT NULL, `op` varchar(32) NOT NULL, `payload` longtext,
  `rolled_back` tinyint NOT NULL DEFAULT 0, `create_time` int NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`), KEY `idx_openid` (`openid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='小程序批量写操作备份'",
'zz_crm_mp_audit_log' => "CREATE TABLE IF NOT EXISTS `zz_crm_mp_audit_log` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT, `site_id` int NOT NULL DEFAULT 100000,
  `openid` varchar(64) NOT NULL DEFAULT '', `role` varchar(16) NOT NULL DEFAULT '',
  `method` varchar(8) NOT NULL DEFAULT 'GET', `path` varchar(160) NOT NULL DEFAULT '',
  `target_id` int NOT NULL DEFAULT 0, `request_hash` char(64) DEFAULT NULL,
  `result_code` int NOT NULL DEFAULT 0, `result_msg` varchar(128) DEFAULT NULL,
  `ip` varchar(64) DEFAULT NULL, `create_time` int NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`), KEY `idx_openid_time` (`openid`,`create_time`), KEY `idx_time` (`create_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='小程序网关操作审计'",
];

$todo = [];
foreach ($alters as $t => $cols) {
    foreach ($cols as $col => $ddl) {
        if (!col_exists($db, $t, $col)) $todo[] = "ALTER TABLE `$t` $ddl";
    }
}
if (!idx_exists($db, 'zz_crm_mp_parent_bind', 'idx_student_status')) {
    $todo[] = "ALTER TABLE `zz_crm_mp_parent_bind` ADD KEY `idx_student_status` (`student_id`,`audit_status`)";
}
foreach ($tables as $ddl) $todo[] = $ddl;

if (!$todo) { echo "already up-to-date\n"; exit(0); }
foreach ($todo as $sql) {
    if ($dry) { echo "DRY: $sql\n"; continue; }
    if (!$db->query($sql)) { fwrite(STDERR, "FAIL: " . $db->error . "\nSQL: $sql\n"); exit(1); }
    echo "OK: " . substr(preg_replace('/\s+/', ' ', $sql), 0, 90) . "\n";
}
echo $dry ? "dry-run done\n" : "migration done\n";
