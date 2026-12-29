import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:qr_flutter/qr_flutter.dart';
import '../config/app_theme.dart';
import '../config/departments.dart';
import '../services/api_service.dart';
import '../widgets/role_badge.dart';

class MemberHomeScreen extends StatefulWidget {
  final ApiService api;
  final VoidCallback onOpenQr;
  const MemberHomeScreen({
    super.key,
    required this.api,
    required this.onOpenQr,
  });

  @override
  State<MemberHomeScreen> createState() => _MemberHomeScreenState();
}

class _MemberHomeScreenState extends State<MemberHomeScreen> {
  Map<String, dynamic>? _dash;
  bool _loading = true;
  bool _busy = false;
  String? _toast;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final res = await widget.api.getDashboard();
    if (!mounted) return;
    setState(() {
      _loading = false;
      if (res.ok) _dash = res.data;
    });
  }

  void _showMsg(String text) {
    setState(() => _toast = text);
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(text)));
  }

  Future<void> _ping(double lat, double lng, bool simulated) async {
    setState(() => _busy = true);
    final res = await widget.api.locationPing(
      lat: lat,
      lng: lng,
      isSimulated: simulated,
    );
    if (!mounted) return;
    setState(() => _busy = false);
    if (res.ok) {
      final dist = res.data['distanceMeters'];
      if (res.data['autoLoggedOut'] == true) {
        _showMsg('Auto-logged out (${dist}m)');
      } else if (res.data['isInside'] == true) {
        _showMsg('Inside zone (${dist}m)');
      } else {
        _showMsg('Outside zone (${dist}m)');
      }
      await _load();
    } else {
      _showMsg(res.message);
    }
  }

  Future<void> _sendRealGps() async {
    try {
      var perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.denied) {
        perm = await Geolocator.requestPermission();
      }
      if (perm == LocationPermission.denied ||
          perm == LocationPermission.deniedForever) {
        _showMsg('Enable location permission');
        return;
      }
      final pos = await Geolocator.getCurrentPosition();
      await _ping(pos.latitude, pos.longitude, false);
    } catch (_) {
      _showMsg('GPS unavailable');
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = widget.api.currentUser!;
    final area = widget.api.activeArea;
    final stats = (_dash?['stats'] as Map<String, dynamic>?) ?? {};
    final history = (_dash?['history'] as List<dynamic>?) ?? [];
    final currentAtt = _dash?['currentAttendance'] as Map<String, dynamic>?;
    final currentStatus = currentAtt?['status']?.toString() ?? 'ABSENT';
    final qrPayload = jsonEncode({
      'app': 'STAGETRACK_ERP',
      'v': 1,
      'token': user.qrToken,
      'sid': user.studentId,
    });

    return Scaffold(
      appBar: AppBar(
        title: Text(area?.name ?? 'Utkarshh Abhinaya'),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 12),
            child: RoleBadge(department: user.department, compact: true),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.all(14),
          children: [
            if (_toast != null) ...[
              Container(
                margin: const EdgeInsets.only(bottom: 10),
                padding:
                    const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                decoration: BoxDecoration(
                  color: AppColors.ink,
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Text(
                  _toast!,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ],
            // Status Card
            Card(
              child: Padding(
                padding: const EdgeInsets.all(18),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                user.name,
                                style: const TextStyle(
                                  fontSize: 20,
                                  fontWeight: FontWeight.w800,
                                  color: AppColors.ink,
                                ),
                              ),
                              const SizedBox(height: 6),
                              Wrap(
                                spacing: 6,
                                runSpacing: 6,
                                children: [
                                  RoleBadge(
                                      department: user.department,
                                      compact: true),
                                  _StatusChip(status: currentStatus),
                                ],
                              ),
                            ],
                          ),
                        ),
                        Text(
                          user.studentId,
                          style: const TextStyle(
                            fontSize: 11,
                            fontFamily: 'monospace',
                            color: AppColors.muted,
                          ),
                        ),
                      ],
                    ),
                    const Divider(height: 26, color: AppColors.border),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceAround,
                      children: [
                        _MiniStat('${stats['attendanceRate'] ?? 0}%', 'Rate'),
                        _MiniStat('${stats['totalHours'] ?? 0}h', 'Hours'),
                        _MiniStat(
                          '${stats['autoLogoutCount'] ?? 0}',
                          'Exits',
                          valueColor: AppColors.red,
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 12),
            // Quick QR Card
            Card(
              child: InkWell(
                borderRadius: BorderRadius.circular(20),
                onTap: widget.onOpenQr,
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(6),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: AppColors.border),
                        ),
                        child: QrImageView(
                          data: qrPayload,
                          size: 72,
                          padding: EdgeInsets.zero,
                        ),
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'My QR Pass',
                              style: TextStyle(
                                fontSize: 15,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                            const SizedBox(height: 3),
                            Text(
                              user.qrToken,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontSize: 11,
                                fontFamily: 'monospace',
                                color: AppColors.muted,
                              ),
                            ),
                            const SizedBox(height: 6),
                            const Text(
                              'Tap to open full pass →',
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                                color: AppColors.crimson,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            const SizedBox(height: 12),
            // Practice Zone GPS Controls
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Row(
                          children: [
                            Icon(Icons.location_on_rounded,
                                size: 17, color: AppColors.crimson),
                            SizedBox(width: 4),
                            Text(
                              'Practice Zone',
                              style: TextStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                          ],
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 9, vertical: 4),
                          decoration: BoxDecoration(
                            color: user.isInsideZone
                                ? AppColors.greenBg
                                : AppColors.redBg,
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            '${user.isInsideZone ? 'Inside' : 'Outside'}${user.lastDistanceM != null ? ' · ${user.lastDistanceM}m' : ''}',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              color: user.isInsideZone
                                  ? AppColors.green
                                  : AppColors.red,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        Expanded(
                          child: FilledButton.icon(
                            style: FilledButton.styleFrom(
                              backgroundColor: AppColors.ink,
                              padding: const EdgeInsets.symmetric(vertical: 11),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(12),
                              ),
                            ),
                            onPressed: _busy ? null : _sendRealGps,
                            icon: const Icon(Icons.my_location_rounded,
                                size: 15, color: AppColors.amber),
                            label: const Text('GPS',
                                style: TextStyle(fontSize: 12)),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: OutlinedButton(
                            style: OutlinedButton.styleFrom(
                              backgroundColor: AppColors.greenBg,
                              foregroundColor: AppColors.green,
                              side: const BorderSide(color: Color(0xFFA7F3D0)),
                              padding: const EdgeInsets.symmetric(vertical: 11),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(12),
                              ),
                            ),
                            onPressed: _busy || area == null
                                ? null
                                : () {
                                    final p = ApiService.offsetMeters(
                                        area.latitude, area.longitude, 14, -10);
                                    _ping(p['lat']!, p['lng']!, true);
                                  },
                            child: const Text('Test In',
                                style: TextStyle(
                                    fontSize: 12, fontWeight: FontWeight.w700)),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: OutlinedButton(
                            style: OutlinedButton.styleFrom(
                              backgroundColor: AppColors.redBg,
                              foregroundColor: AppColors.red,
                              side: const BorderSide(color: Color(0xFFFECACA)),
                              padding: const EdgeInsets.symmetric(vertical: 11),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(12),
                              ),
                            ),
                            onPressed: _busy || area == null
                                ? null
                                : () {
                                    final p = ApiService.offsetMeters(
                                      area.latitude,
                                      area.longitude,
                                      area.radiusMeters + 65,
                                      40,
                                    );
                                    _ping(p['lat']!, p['lng']!, true);
                                  },
                            child: const Text('Test Out',
                                style: TextStyle(
                                    fontSize: 12, fontWeight: FontWeight.w700)),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 12),
            // Recent Attendance
            Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Padding(
                      padding: EdgeInsets.symmetric(horizontal: 4),
                      child: Text(
                        'Recent',
                        style: TextStyle(
                            fontSize: 14, fontWeight: FontWeight.w800),
                      ),
                    ),
                    const SizedBox(height: 8),
                    if (_loading)
                      const Center(
                        child: Padding(
                          padding: EdgeInsets.all(20),
                          child: CircularProgressIndicator(),
                        ),
                      )
                    else if (history.isEmpty)
                      const Padding(
                        padding: EdgeInsets.all(20),
                        child: Center(
                          child: Text('No records yet',
                              style: TextStyle(
                                  fontSize: 12, color: AppColors.muted)),
                        ),
                      )
                    else
                      ...history.take(8).map((item) {
                        final row = item as Map<String, dynamic>;
                        final s = row['session'] as Map<String, dynamic>? ?? {};
                        final mins = (row['durationMins'] as num?)?.toInt();
                        return ListTile(
                          dense: true,
                          contentPadding:
                              const EdgeInsets.symmetric(horizontal: 4),
                          title: Text(
                            s['title']?.toString() ?? 'Session',
                            style: const TextStyle(
                                fontSize: 12.5, fontWeight: FontWeight.w700),
                          ),
                          subtitle: Text(
                            '${s['date'] ?? ''} · ${formatDuration(mins)}',
                            style: const TextStyle(
                                fontSize: 11, color: AppColors.muted),
                          ),
                          trailing:
                              _StatusChip(status: row['status']?.toString() ?? ''),
                        );
                      }),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _MiniStat extends StatelessWidget {
  final String value;
  final String label;
  final Color? valueColor;
  const _MiniStat(this.value, this.label, {this.valueColor});

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(
          value,
          style: TextStyle(
            fontSize: 20,
            fontWeight: FontWeight.w800,
            color: valueColor ?? AppColors.ink,
          ),
        ),
        Text(
          label,
          style: const TextStyle(fontSize: 11, color: AppColors.muted),
        ),
      ],
    );
  }
}

class _StatusChip extends StatelessWidget {
  final String status;
  const _StatusChip({required this.status});

  @override
  Widget build(BuildContext context) {
    final isIn = status == 'CHECKED_IN';
    final isAuto = status == 'AUTO_LOGGED_OUT';
    final bg = isIn
        ? AppColors.greenBg
        : isAuto
            ? AppColors.redBg
            : const Color(0xFFF3F2EE);
    final fg = isIn
        ? AppColors.green
        : isAuto
            ? AppColors.red
            : AppColors.muted;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        formatStatusLabel(status),
        style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: fg),
      ),
    );
  }
}
