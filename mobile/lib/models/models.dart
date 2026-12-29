class AppUser {
  final String id;
  final String name;
  final String email;
  final String role; // HEAD | MEMBER
  final String department;
  final String studentId;
  final String? phone;
  final String? yearOfStudy;
  final String qrToken;
  final double? lastLat;
  final double? lastLng;
  final double? lastDistanceM;
  final bool isInsideZone;

  AppUser({
    required this.id,
    required this.name,
    required this.email,
    required this.role,
    required this.department,
    required this.studentId,
    this.phone,
    this.yearOfStudy,
    required this.qrToken,
    this.lastLat,
    this.lastLng,
    this.lastDistanceM,
    required this.isInsideZone,
  });

  bool get isHead => role == 'HEAD';

  factory AppUser.fromJson(Map<String, dynamic> j) => AppUser(
        id: j['id'] ?? '',
        name: j['name'] ?? '',
        email: j['email'] ?? '',
        role: j['role'] ?? 'MEMBER',
        department: j['department'] ?? 'SET',
        studentId: j['studentId'] ?? '',
        phone: j['phone'],
        yearOfStudy: j['yearOfStudy'],
        qrToken: j['qrToken'] ?? '',
        lastLat: (j['lastLat'] as num?)?.toDouble(),
        lastLng: (j['lastLng'] as num?)?.toDouble(),
        lastDistanceM: (j['lastDistanceM'] as num?)?.toDouble(),
        isInsideZone: j['isInsideZone'] == true,
      );
}

class PracticeArea {
  final String id;
  final String name;
  final String building;
  final String campus;
  final double latitude;
  final double longitude;
  final int radiusMeters;
  final bool autoLogoutEnabled;

  PracticeArea({
    required this.id,
    required this.name,
    required this.building,
    required this.campus,
    required this.latitude,
    required this.longitude,
    required this.radiusMeters,
    required this.autoLogoutEnabled,
  });

  factory PracticeArea.fromJson(Map<String, dynamic> j) => PracticeArea(
        id: j['id'] ?? '',
        name: j['name'] ?? 'Practice Area',
        building: j['building'] ?? '',
        campus: j['campus'] ?? '',
        latitude: (j['latitude'] as num?)?.toDouble() ?? 19.07609,
        longitude: (j['longitude'] as num?)?.toDouble() ?? 72.877426,
        radiusMeters: (j['radiusMeters'] as num?)?.toInt() ?? 75,
        autoLogoutEnabled: j['autoLogoutEnabled'] != false,
      );
}

class ActiveSession {
  final String id;
  final String title;
  final String date;
  final String startTime;
  final String status;

  ActiveSession({
    required this.id,
    required this.title,
    required this.date,
    required this.startTime,
    required this.status,
  });

  factory ActiveSession.fromJson(Map<String, dynamic> j) => ActiveSession(
        id: j['id'] ?? '',
        title: j['title'] ?? '',
        date: j['date'] ?? '',
        startTime: j['startTime'] ?? '',
        status: j['status'] ?? 'ACTIVE',
      );
}

class FeedEvent {
  final String id;
  final String eventType;
  final double? distanceMeters;
  final String detail;
  final DateTime createdAt;
  final String userName;
  final String department;

  FeedEvent({
    required this.id,
    required this.eventType,
    this.distanceMeters,
    required this.detail,
    required this.createdAt,
    required this.userName,
    required this.department,
  });

  factory FeedEvent.fromJson(Map<String, dynamic> j) {
    final u = j['user'] as Map<String, dynamic>?;
    return FeedEvent(
      id: j['id'] ?? '',
      eventType: j['eventType'] ?? '',
      distanceMeters: (j['distanceMeters'] as num?)?.toDouble(),
      detail: j['detail'] ?? '',
      createdAt:
          DateTime.tryParse(j['createdAt'] ?? '')?.toLocal() ?? DateTime.now(),
      userName: u?['name'] ?? 'Member',
      department: u?['department'] ?? 'SET',
    );
  }
}

class MemberListItem {
  final AppUser user;
  final String? currentAttendanceId;
  final String currentStatus; // CHECKED_IN | CHECKED_OUT | AUTO_LOGGED_OUT | ABSENT

  MemberListItem({
    required this.user,
    this.currentAttendanceId,
    required this.currentStatus,
  });

  factory MemberListItem.fromJson(Map<String, dynamic> j) {
    final att = j['currentAttendance'] as Map<String, dynamic>?;
    return MemberListItem(
      user: AppUser.fromJson(j),
      currentAttendanceId: att?['id'],
      currentStatus: att?['status'] ?? 'ABSENT',
    );
  }
}
