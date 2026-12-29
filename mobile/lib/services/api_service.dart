import 'dart:convert';
import 'dart:math' as math;
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import '../models/models.dart';

class ApiResult {
  final bool ok;
  final int status;
  final Map<String, dynamic> data;
  String get message =>
      (data['message'] ?? data['error'] ?? (ok ? 'Done' : 'Error')).toString();

  ApiResult({required this.ok, required this.status, required this.data});
}

/// Central API + Auth state store connected to the StageTrack backend.
class ApiService extends ChangeNotifier {
  static const _tokenKey = 'stagetrack_token';
  static const _urlKey = 'stagetrack_base_url';

  String _baseUrl = _defaultBaseUrl();
  String? _token;
  AppUser? currentUser;
  PracticeArea? activeArea;
  ActiveSession? activeSession;
  bool initialized = false;

  String get baseUrl => _baseUrl;
  bool get isLoggedIn => currentUser != null && _token != null;

  static String _defaultBaseUrl() {
    // Override at release build time with:
    // flutter build apk --release --dart-define=API_BASE_URL=https://your-app.onrender.com
    const envUrl = String.fromEnvironment('API_BASE_URL');
    if (envUrl.isNotEmpty) return envUrl;
    if (kIsWeb) return 'http://localhost:3000';
    // Android emulator routes localhost to host machine via 10.0.2.2
    return defaultTargetPlatform == TargetPlatform.android
        ? 'http://10.0.2.2:3000'
        : 'http://localhost:3000';
  }

  Future<void> init() async {
    final prefs = await SharedPreferences.getInstance();
    _baseUrl = prefs.getString(_urlKey) ?? _defaultBaseUrl();
    _token = prefs.getString(_tokenKey);
    if (_token != null) {
      await refreshMe();
    }
    initialized = true;
    notifyListeners();
  }

  Future<void> setBaseUrl(String url) async {
    var clean = url.trim();
    if (clean.endsWith('/')) clean = clean.substring(0, clean.length - 1);
    _baseUrl = clean;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_urlKey, _baseUrl);
    notifyListeners();
  }

  Map<String, String> _headers() => {
        'Content-Type': 'application/json',
        if (_token != null) 'Authorization': 'Bearer $_token',
      };

  Future<ApiResult> _send(
    String method,
    String path, {
    Map<String, dynamic>? body,
  }) async {
    try {
      final uri = Uri.parse('$_baseUrl$path');
      late http.Response res;
      if (method == 'GET') {
        res = await http
            .get(uri, headers: _headers())
            .timeout(const Duration(seconds: 12));
      } else if (method == 'POST') {
        res = await http
            .post(uri, headers: _headers(), body: jsonEncode(body ?? {}))
            .timeout(const Duration(seconds: 12));
      } else if (method == 'PUT') {
        res = await http
            .put(uri, headers: _headers(), body: jsonEncode(body ?? {}))
            .timeout(const Duration(seconds: 12));
      } else {
        res = await http
            .patch(uri, headers: _headers(), body: jsonEncode(body ?? {}))
            .timeout(const Duration(seconds: 12));
      }

      Map<String, dynamic> decoded = {};
      if (res.body.isNotEmpty) {
        final raw = jsonDecode(res.body);
        if (raw is Map<String, dynamic>) decoded = raw;
      }
      return ApiResult(
        ok: res.statusCode >= 200 && res.statusCode < 300,
        status: res.statusCode,
        data: decoded,
      );
    } catch (_) {
      return ApiResult(
        ok: false,
        status: 0,
        data: {'error': 'Cannot reach server ($_baseUrl)'},
      );
    }
  }

  Future<ApiResult> login(String email, String password) async {
    final res = await _send('POST', '/api/auth/login', body: {
      'email': email.trim(),
      'password': password,
    });
    if (res.ok && res.data['token'] is String) {
      _token = res.data['token'] as String;
      currentUser = AppUser.fromJson(res.data['user']);
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_tokenKey, _token!);
      await refreshMe();
      notifyListeners();
    }
    return res;
  }

  Future<ApiResult> register({
    required String name,
    required String email,
    required String password,
    required String department,
    required String phone,
    required String yearOfStudy,
  }) async {
    final res = await _send('POST', '/api/auth/register', body: {
      'name': name.trim(),
      'email': email.trim(),
      'password': password,
      'department': department,
      'phone': phone.trim(),
      'yearOfStudy': yearOfStudy,
    });
    if (res.ok && res.data['token'] is String) {
      _token = res.data['token'] as String;
      currentUser = AppUser.fromJson(res.data['user']);
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_tokenKey, _token!);
      await refreshMe();
      notifyListeners();
    }
    return res;
  }

  Future<void> logout() async {
    _token = null;
    currentUser = null;
    activeSession = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_tokenKey);
    notifyListeners();
  }

  Future<void> refreshMe() async {
    final res = await _send('GET', '/api/auth/me');
    if (!res.ok) return;
    if (res.data['user'] != null) {
      currentUser = AppUser.fromJson(res.data['user']);
    } else {
      _token = null;
      currentUser = null;
    }
    if (res.data['activeArea'] != null) {
      activeArea = PracticeArea.fromJson(res.data['activeArea']);
    }
    activeSession = res.data['activeSession'] != null
        ? ActiveSession.fromJson(res.data['activeSession'])
        : null;
    notifyListeners();
  }

  Future<ApiResult> getDashboard() => _send('GET', '/api/dashboard');

  Future<ApiResult> getMembers() => _send('GET', '/api/members');

  Future<ApiResult> getArea() => _send('GET', '/api/area');

  Future<ApiResult> saveArea(Map<String, dynamic> payload) async {
    final res = await _send('PUT', '/api/area', body: payload);
    if (res.ok && res.data['area'] != null) {
      activeArea = PracticeArea.fromJson(res.data['area']);
      notifyListeners();
    }
    return res;
  }

  Future<ApiResult> startSession(String title) async {
    final res = await _send('POST', '/api/sessions', body: {'title': title});
    if (res.ok) await refreshMe();
    return res;
  }

  Future<ApiResult> closeSession(String sessionId) async {
    final res = await _send('POST', '/api/sessions/$sessionId/close');
    if (res.ok) await refreshMe();
    return res;
  }

  Future<ApiResult> scanQr({
    required String qrRaw,
    String mode = 'AUTO',
    double? memberLat,
    double? memberLng,
    bool useMemberLastLocation = false,
  }) =>
      _send('POST', '/api/attendance/scan', body: {
        'qrRaw': qrRaw,
        'mode': mode,
        'memberLat': ?memberLat,
        'memberLng': ?memberLng,
        'useMemberLastLocation': useMemberLastLocation,
      });

  Future<ApiResult> locationPing({
    required double lat,
    required double lng,
    String? userId,
    bool isSimulated = false,
  }) async {
    final res = await _send('POST', '/api/attendance/location-ping', body: {
      'lat': lat,
      'lng': lng,
      'userId': ?userId,
      'isSimulated': isSimulated,
    });
    if (res.ok && userId == null && res.data['user'] != null) {
      currentUser = AppUser.fromJson(res.data['user']);
      notifyListeners();
    }
    return res;
  }

  Future<ApiResult> checkout({
    String? attendanceId,
    bool bulkAll = false,
    String? sessionId,
    String? notes,
  }) =>
      _send('POST', '/api/attendance/checkout', body: {
        'attendanceId': ?attendanceId,
        if (bulkAll) 'bulkAll': true,
        'sessionId': ?sessionId,
        'notes': ?notes,
      });

  Future<ApiResult> getAttendanceLogs({
    String department = 'ALL',
    String status = 'ALL',
  }) =>
      _send(
        'GET',
        '/api/attendance?events=1&department=$department&status=$status',
      );

  Future<ApiResult> updateProfile({
    required String name,
    required String phone,
    required String yearOfStudy,
    required String department,
  }) async {
    final res = await _send('PATCH', '/api/profile', body: {
      'name': name.trim(),
      'phone': phone.trim(),
      'yearOfStudy': yearOfStudy,
      'department': department,
    });
    if (res.ok && res.data['user'] != null) {
      currentUser = AppUser.fromJson(res.data['user']);
      notifyListeners();
    }
    return res;
  }

  Future<ApiResult> updateMemberRole(String memberId, String department) =>
      _send('PATCH', '/api/members/$memberId', body: {'department': department});

  Future<ApiResult> regenerateQr({String? userId}) async {
    final res = await _send('POST', '/api/qr/regenerate', body: {
      'userId': ?userId,
    });
    if (res.ok && userId == null && res.data['user'] != null) {
      currentUser = AppUser.fromJson(res.data['user']);
      notifyListeners();
    }
    return res;
  }

  /// Helper to offset coordinates in meters for inside/outside geofence testing.
  static Map<String, double> offsetMeters(
    double lat,
    double lng,
    double northM,
    double eastM,
  ) {
    const r = 6371000.0;
    final dLat = northM / r;
    final dLng = eastM / (r * math.cos(lat * math.pi / 180));
    return {
      'lat': double.parse((lat + dLat * 180 / math.pi).toStringAsFixed(6)),
      'lng': double.parse((lng + dLng * 180 / math.pi).toStringAsFixed(6)),
    };
  }
}
