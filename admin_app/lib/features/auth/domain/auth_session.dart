class AuthSession {
  AuthSession({
    required this.adminId,
    required this.fullName,
    required this.email,
    required this.role,
    required this.accessToken,
    required this.refreshToken,
  });

  final int adminId;
  final String fullName;
  final String email;
  final String role;
  final String accessToken;
  final String refreshToken;

  Map<String, dynamic> toMap() {
    return {
      'adminId': adminId,
      'fullName': fullName,
      'email': email,
      'role': role,
      'accessToken': accessToken,
      'refreshToken': refreshToken,
    };
  }

  factory AuthSession.fromApi(Map<String, dynamic> json) {
    final admin = (json['admin'] as Map<String, dynamic>? ?? <String, dynamic>{});
    return AuthSession(
      adminId: (admin['adminId'] as num?)?.toInt() ?? 0,
      fullName: admin['fullName'] as String? ?? '',
      email: admin['email'] as String? ?? '',
      role: admin['role'] as String? ?? '',
      accessToken: json['accessToken'] as String? ?? '',
      refreshToken: json['refreshToken'] as String? ?? '',
    );
  }

  factory AuthSession.fromStorage(Map<String, dynamic> json) {
    return AuthSession(
      adminId: (json['adminId'] as num?)?.toInt() ?? 0,
      fullName: json['fullName'] as String? ?? '',
      email: json['email'] as String? ?? '',
      role: json['role'] as String? ?? '',
      accessToken: json['accessToken'] as String? ?? '',
      refreshToken: json['refreshToken'] as String? ?? '',
    );
  }
}
