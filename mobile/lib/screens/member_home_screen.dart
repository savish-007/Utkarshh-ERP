import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:qr_flutter/qr_flutter.dart';
import '../config/app_theme.dart';
import '../config/departments.dart';
import '../services/api_service.dart';
import '../services/location_helper.dart';
import '../widgets/role_badge.dart';
import '../widgets/stage_widgets.dart';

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

  void _showMsg(String text, {SnackBarAction? action}) {
    setState(() => _toast = text);
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(text), action: action));
  }

  Future<void> _ping(double lat, double lng) async {
    setState(() => _busy = true);
    final res = await widget.api.locationPing(lat: lat, lng: lng);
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
    setState(() => _busy = true);
    final loc = await LocationHelper.getCurrentPosition();
    if (!mounted) return;
    if (loc.position == null) {
      setState(() => _busy = false);
      _showMsg(
        loc.error ?? 'GPS unavailable',
        action: (loc.openLocationSettings || loc.openAppSettings)
            ? SnackBarAction(
                label: 'Settings',
                textColor: AppColors.brass,
                onPressed: () {
                  if (loc.openLocationSettings) {
                    Geolocator.openLocationSettings();
                  } else {
                    Geolocator.openAppSettings();
                  }
                },
              )
            : null,
      );
      return;
    }
    await _ping(loc.position!.latitude, loc.position!.longitude);
  }

  @override
  Widget build(BuildContext context) {
    final user = widget.api.currentUser!;
    final area = widget.api.activeArea;
    final meta = getDepartmentMeta(user.department);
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
        title: Row(
          children: [
            Container(
              height: 30,
              width: 30,
              padding: const EdgeInsets.all(3),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(9),
                border: Border.all(color: AppColors.border),
              ),
              child: Image.asset('assets/logo.png', fit: BoxFit.contain),
            ),
            const SizedBox(width: 9),
            Expanded(
              child: Text(
                area?.name ?? 'Utkarshh Abhinaya',
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 16.5),
              ),
            ),
          ],
        ),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 14),
            child: RoleBadge(department: user.department, compact: true),
          ),
        ],
      ),
      body: RefreshIndicator(
        color: AppColors.crimson,
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
          children: [
            if (_toast != null) ...[
              Container(
                margin: const EdgeInsets.only(bottom: 12),
                padding:
                    const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
                decoration: BoxDecoration(
                  color: AppColors.ink,
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.info_outline_rounded,
                        size: 16, color: AppColors.brass),
                    const SizedBox(width: 8),
                    Expanded(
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
                ),
              ),
            ],
            // Deep Stage Ink Hero Card
            StageHero(
              accentColor: meta.color,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      StageAvatar(name: user.name, size: 46),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              user.name,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontSize: 19,
                                fontWeight: FontWeight.w800,
                                color: Colors.white,
                                letterSpacing: -0.3,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Wrap(
                              spacing: 6,
                              runSpacing: 4,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              children: [
                                StatusPill(
                                  status: currentStatus,
                                  darkSurface: true,
                                ),
                                Text(
                                  user.studentId,
                                  style: const TextStyle(
                                    fontSize: 11,
                                    fontFamily: 'monospace',
                                    color: Colors.white60,
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 18),
                  Container(
                    padding: const EdgeInsets.symmetric(vertical: 12),
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.08),
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(
                        color: Colors.white.withValues(alpha: 0.10),
                      ),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: _HeroStat(
                            '${stats['attendanceRate'] ?? 0}%',
                            'Rate',
                            AppColors.brassLight,
                          ),
                        ),
                        Container(
                          width: 1,
                          height: 28,
                          color: Colors.white.withValues(alpha: 0.14),
                        ),
                        Expanded(
                          child: _HeroStat(
                            '${stats['totalHours'] ?? 0}h',
                            'Hours',
                            Colors.white,
                          ),
                        ),
                        Container(
                          width: 1,
                          height: 28,
                          color: Colors.white.withValues(alpha: 0.14),
                        ),
                        Expanded(
                          child: _HeroStat(
                            '${stats['autoLogoutCount'] ?? 0}',
                            'Exits',
                            const Color(0xFFFCA5A5),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
            // Ticket-Style Quick QR Pass Card
            StageCard(
              onTap: widget.onOpenQr,
              padding: const EdgeInsets.all(14),
              child: Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(7),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: AppColors.ink, width: 1.5),
                    ),
                    child: QrImageView(
                      data: qrPayload,
                      size: 68,
                      padding: EdgeInsets.zero,
                    ),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'QR Entry Pass',
                          style: TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w800,
                            color: AppColors.ink,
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
                        const SizedBox(height: 8),
                        const Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(
                              'Open badge',
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w800,
                                color: AppColors.crimson,
                              ),
                            ),
                            SizedBox(width: 3),
                            Icon(Icons.arrow_forward_rounded,
                                size: 14, color: AppColors.crimson),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
            // Practice Zone GPS Card (no Test In/Out)
            StageCard(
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
                              size: 18, color: AppColors.crimson),
                          SizedBox(width: 5),
                          Text(
                            'Practice Zone',
                            style: TextStyle(
                              fontSize: 14.5,
                              fontWeight: FontWeight.w800,
                              color: AppColors.ink,
                            ),
                          ),
                        ],
                      ),
                      Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          color: user.isInsideZone
                              ? AppColors.greenBg
                              : AppColors.redBg,
                          borderRadius: BorderRadius.circular(999),
                          border: Border.all(
                            color: user.isInsideZone
                                ? AppColors.greenBorder
                                : AppColors.redBorder,
                          ),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Container(
                              height: 6,
                              width: 6,
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                color: user.isInsideZone
                                    ? AppColors.green
                                    : AppColors.red,
                              ),
                            ),
                            const SizedBox(width: 5),
                            Text(
                              '${user.isInsideZone ? 'Inside' : 'Outside'}${user.lastDistanceM != null ? ' · ${user.lastDistanceM}m' : ''}',
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w700,
                                color: user.isInsideZone
                                    ? AppColors.green
                                    : AppColors.red,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  SizedBox(
                    width: double.infinity,
                    height: 48,
                    child: FilledButton.icon(
                      style: FilledButton.styleFrom(
                        backgroundColor: AppColors.ink,
                        foregroundColor: Colors.white,
                      ),
                      onPressed: _busy ? null : _sendRealGps,
                      icon: _busy
                          ? const SizedBox(
                              height: 16,
                              width: 16,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: AppColors.brass,
                              ),
                            )
                          : const Icon(Icons.my_location_rounded,
                              size: 17, color: AppColors.brass),
                      label: Text(_busy ? 'Locating...' : 'Check GPS'),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            // Recent Attendance
            const Padding(
              padding: EdgeInsets.symmetric(horizontal: 4, vertical: 6),
              child: Text(
                'RECENT',
                style: TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 1.4,
                  color: AppColors.muted,
                ),
              ),
            ),
            StageCard(
              padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 14),
              child: _loading
                  ? const Center(
                      child: Padding(
                        padding: EdgeInsets.all(24),
                        child: CircularProgressIndicator(
                            color: AppColors.crimson),
                      ),
                    )
                  : history.isEmpty
                      ? const StageEmpty(
                          icon: Icons.event_note_outlined,
                          label: 'No records yet',
                        )
                      : Column(
                          children: history.take(8).toList().asMap().entries.map(
                            (entry) {
                              final idx = entry.key;
                              final row = entry.value as Map<String, dynamic>;
                              final s =
                                  row['session'] as Map<String, dynamic>? ?? {};
                              final mins =
                                  (row['durationMins'] as num?)?.toInt();
                              return Container(
                                padding:
                                    const EdgeInsets.symmetric(vertical: 11),
                                decoration: BoxDecoration(
                                  border: idx == 0
                                      ? null
                                      : const Border(
                                          top: BorderSide(
                                              color: AppColors.border),
                                        ),
                                ),
                                child: Row(
                                  children: [
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            s['title']?.toString() ?? 'Session',
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                            style: const TextStyle(
                                              fontSize: 13,
                                              fontWeight: FontWeight.w700,
                                              color: AppColors.ink,
                                            ),
                                          ),
                                          const SizedBox(height: 2),
                                          Text(
                                            '${s['date'] ?? ''} · ${formatDuration(mins)}',
                                            style: const TextStyle(
                                              fontSize: 11,
                                              color: AppColors.muted,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                    const SizedBox(width: 8),
                                    StatusPill(
                                      status: row['status']?.toString() ?? '',
                                    ),
                                  ],
                                ),
                              );
                            },
                          ).toList(),
                        ),
            ),
          ],
        ),
      ),
    );
  }
}

class _HeroStat extends StatelessWidget {
  final String value;
  final String label;
  final Color valueColor;

  const _HeroStat(this.value, this.label, this.valueColor);

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(
          value,
          style: TextStyle(
            fontSize: 20,
            fontWeight: FontWeight.w800,
            color: valueColor,
          ),
        ),
        const SizedBox(height: 2),
        Text(
          label,
          style: const TextStyle(
            fontSize: 10.5,
            fontWeight: FontWeight.w600,
            color: Colors.white70,
          ),
        ),
      ],
    );
  }
}
