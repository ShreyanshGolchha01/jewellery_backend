import 'package:flutter_dotenv/flutter_dotenv.dart';

class AppEnv {
  AppEnv._();

  static String get apiBaseUrl {
    final value = dotenv.env['API_BASE_URL'];
    if (value == null || value.isEmpty) {
      throw StateError('API_BASE_URL is missing from .env');
    }
    return value;
  }

  static int get defaultShopId {
    final value = dotenv.env['DEFAULT_SHOP_ID'];
    return int.tryParse(value ?? '') ?? 1;
  }
}
