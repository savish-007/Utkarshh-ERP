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

class MemberQrScreen extends StatefulWidget {
  final ApiService api;
  const MemberQrScreen({super.key, required this.api});

  @override
  State<MemberQrScreen> createState() => _MemberQrScreenState();
}

class _MemberQrScreenState extends State<MemberQrScreen> {
  bool _busy = false;

  void _msg(String text, {SnackBarAction? action}) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(text), action: action));
  }

  Future<void> _verifyGps() async {
    setState(() => _busy = true);
    try {
      final loc = await LocationHelper.getCurrentPosition();
      if (!mounted) return;
      if (loc.position == null) {
        _msg(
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
      final res = await widget.api.locationPing(
        lat: loc.position!.latitude,
        lng: loc.position!.longitude,
      );
      if (res.ok) {
        final d = res.data['distanceMeters'];
        _msg(res.data['isInside'] == true
            ? 'Inside (${d}m)'
            : 'Outside (${d}m)');
      } else {
        _msg(res.message);
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _regenerate() async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AppColors.surface,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
        title: const Text('Refresh QR?',
            style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Cancel')),
          FilledButton(
              style: FilledButton.styleFrom(backgroundColor: AppColors.crimson),
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Refresh')),
        ],
      ),
    );
    if (confirm != true) return;
    setState(() => _busy = true);
    final res = await widget.api.regenerateQr();
    if (mounted) {
      setState(() => _busy = false);
      _msg(res.ok ? 'QR updated' : res.message);
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = widget.api.currentUser!;
    final area = widget.api.activeArea;
    final meta = getDepartmentMeta(user.department);
    final payload = jsonEncode({
      'app': 'STAGETRACK_ERP',
      'v': 1,
      'token': user.qrToken,
      'sid': user.studentId,
    });

    return Scaffold(
      appBar: AppBar(title: const Text('QR Pass')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
        children: [
          // Collectible Theater Ticket ID Pass
          StageCard(
            radius: 26,
            child: Column(
              children: [
                Container(
                  width: double.infinity,
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: [
                        AppColors.ink,
                        Color.lerp(AppColors.ink, meta.color, 0.72)!,
                      ],
                    ),
                  ),
                  padding: const EdgeInsets.fromLTRB(20, 18, 20, 18),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.center,
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'UTKARSHH ABHINAYA',
                              style: TextStyle(
                                fontSize: 10,
                                fontWeight: FontWeight.w800,
                                letterSpacing: 1.8,
                                color: AppColors.brassLight,
                              ),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              user.name,
                              style: const TextStyle(
                                fontSize: 22,
                                fontWeight: FontWeight.w800,
                                color: Colors.white,
                                letterSpacing: -0.4,
                              ),
                            ),
                            const SizedBox(height: 3),
                            Text(
                              '${user.studentId}${user.yearOfStudy != null ? ' · ${user.yearOfStudy}' : ''}',
                              style: const TextStyle(
                                fontSize: 11.5,
                                fontFamily: 'monospace',
                                color: Colors.white70,
                              ),
                            ),
                          ],
                        ),
                      ),
                      Container(
                        height: 46,
                        width: 46,
                        padding: const EdgeInsets.all(5),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(
                            color: AppColors.brass,
                            width: 1.4,
                          ),
                        ),
                        child:
                            Image.asset('assets/logo.png', fit: BoxFit.contain),
                      ),
                    ],
                  ),
                ),
                // Thin brass accent line
                Container(
                  height: 3,
                  width: double.infinity,
                  color: AppColors.brass,
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(24, 20, 24, 10),
                  child: Column(
                    children: [
                      RoleBadge(department: user.department),
                      const SizedBox(height: 18),
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(22),
                          border: Border.all(color: AppColors.ink, width: 2.2),
                          boxShadow: [
                            BoxShadow(
                              color: AppColors.ink.withValues(alpha: 0.06),
                              blurRadius: 12,
                              offset: const Offset(0, 4),
                            ),
                          ],
                        ),
                        child: QrImageView(
                          data: payload,
                          size: 215,
                          backgroundColor: Colors.white,
                        ),
                      ),
                      const SizedBox(height: 14),
                      Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 14, vertical: 7),
                        decoration: BoxDecoration(
                          color: AppColors.surfaceAlt,
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: AppColors.border),
                        ),
                        child: Text(
                          user.qrToken,
                          style: const TextStyle(
                            fontFamily: 'monospace',
                            fontSize: 12,
                            fontWeight: FontWeight.w800,
                            letterSpacing: 0.6,
                            color: AppColors.ink,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const TicketDivider(),
                Padding(
                  padding: const EdgeInsets.fromLTRB(20, 4, 20, 18),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Expanded(
                        child: Row(
                          children: [
                            const Icon(Icons.location_on_rounded,
                                size: 15, color: AppColors.crimson),
                            const SizedBox(width: 5),
                            Expanded(
                              child: Text(
                                area?.name ?? 'Practice Area',
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                  color: AppColors.muted,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                      Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 9, vertical: 3),
                        decoration: BoxDecoration(
                          color: user.isInsideZone
                              ? AppColors.greenBg
                              : AppColors.redBg,
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(
                          user.isInsideZone ? 'Inside' : 'Outside',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w800,
                            color: user.isInsideZone
                                ? AppColors.green
                                : AppColors.red,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 18),
          Row(
            children: [
              Expanded(
                child: SizedBox(
                  height: 50,
                  child: FilledButton.icon(
                    style: FilledButton.styleFrom(
                      backgroundColor: AppColors.ink,
                      foregroundColor: Colors.white,
                    ),
                    onPressed: _busy ? null : _verifyGps,
                    icon: const Icon(Icons.my_location_rounded,
                        size: 18, color: AppColors.brass),
                    label: const Text('Check GPS'),
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: SizedBox(
                  height: 50,
                  child: OutlinedButton.icon(
                    style: OutlinedButton.styleFrom(
                      backgroundColor: AppColors.redBg,
                      foregroundColor: AppColors.red,
                      side: const BorderSide(color: AppColors.redBorder),
                    ),
                    onPressed: _busy ? null : _regenerate,
                    icon: const Icon(Icons.refresh_rounded, size: 18),
                    label: const Text('Refresh QR'),
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
