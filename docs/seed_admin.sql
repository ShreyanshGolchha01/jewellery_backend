-- Seed admin account for local testing.
-- Password used: Admin@123 (bcrypt hash below)

INSERT INTO admins (
  full_name,
  email,
  phone,
  password_hash,
  role,
  is_active
)
VALUES (
  'Local Super Admin',
  'admin@jewellery.local',
  '+919999999999',
  '$2b$10$6tYp13toKqEIa4jmqC4IA.JvdP/Yd.doG5nGldQaIDubOl1masjre',
  'SUPER_ADMIN',
  1
)
ON DUPLICATE KEY UPDATE
  full_name = VALUES(full_name),
  phone = VALUES(phone),
  password_hash = VALUES(password_hash),
  role = VALUES(role),
  is_active = VALUES(is_active),
  updated_at = NOW();
