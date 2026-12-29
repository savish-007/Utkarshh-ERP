import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:qr_flutter/qr_flutter.dart';
import '../config/app_theme.dart';
import '../config/departments.dart';
import '../services/api_service.dart';
import '../services/location_helper.dart';
import '../widgets/role_badge.dart';

class MemberQrScreen extends StatefulWidget {
  final ApiService api;
  const MemberQrScreen({super.key, required this.api});

  @override
  State<MemberQrScreen> createState() => _MemberQrScreenState();
}

class _MemberQrScreenState extends State<MemberQrScreen> {
  bool _busy = false;

  void _msg(String text) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(text)));
  }

  Future<void> _verifyGps() async {
    setState(() => _busy = true);
    try {
      final loc = await LocationHelper.getCurrentPosition();
      if (!mounted) return;
      if (loc.position == null) {
        final msg = loc.error ?? 'GPS unavailable';
        ScaffoldMessenger.of(context)
          ..hideCurrentSnackBar()
          ..showSnackBar(
            SnackBar(
              content: Text(msg),
              action: (loc.openLocationSettings || loc.openAppSettings)
                  ? SnackBarAction(
                      label: 'Settings',
                      onPressed: () {
                        if (loc.openLocationSettings) {
                          Geolocator.openLocationSettings();
                        } else {
                          Geolocator.openAppSettings();
                        }
                      },
                    )
                  : null,
            ),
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
        title: const Text('Refresh QR?', style: TextStyle(fontSize: 16)),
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
        padding: const EdgeInsets.all(20),
        children: [
          Card(
            clipBehavior: Clip.antiAlias,
            child: Column(
              children: [
                Container(
                  width: double.infinity,
                  color: meta.color,
                  padding: const EdgeInsets.all(20),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'UTKARSHH ABHINAYA',
                        style: TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 1.4,
                          color: Colors.white70,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        user.name,
                        style: const TextStyle(
                          fontSize: 22,
                          fontWeight: FontWeight.w800,
                          color: Colors.white,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        '${user.studentId}${user.yearOfStudy != null ? ' · ${user.yearOfStudy}' : ''}',
                        style: TextStyle(
                          fontSize: 12,
                          fontFamily: 'monospace',
                          color: Colors.white.withValues(alpha: 0.9),
                        ),
                      ),
                    ],
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.all(24),
                  child: Column(
                    children: [
                      RoleBadge(department: user.department),
                      const SizedBox(height: 18),
                      Container(
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(20),
                          border: Border.all(color: AppColors.ink, width: 2),
                        ),
                        child: QrImageView(
                          data: payload,
                          size: 220,
                          backgroundColor: Colors.white,
                        ),
                      ),
                      const SizedBox(height: 14),
                      Text(
                        user.qrToken,
                        style: const TextStyle(
                          fontFamily: 'monospace',
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: AppColors.ink,
                        ),
                      ),
                      const Divider(height: 28, color: AppColors.border),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: Row(
                              children: [
                                const Icon(Icons.location_on_rounded,
                                    size: 16, color: AppColors.crimson),
                                const SizedBox(width: 4),
                                Expanded(
                                  child: Text(
                                    area?.name ?? 'Zone',
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                        fontSize: 12, color: AppColors.muted),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          Text(
                            user.isInsideZone ? 'Inside' : 'Outside',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w800,
                              color: user.isInsideZone
                                  ? AppColors.green
                                  : AppColors.red,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: FilledButton.icon(
                  style: FilledButton.styleFrom(
                    backgroundColor: AppColors.green,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16),
                    ),
                  ),
                  onPressed: _busy ? null : _verifyGps,
                  icon: const Icon(Icons.my_location_rounded, size: 18),
                  label: const Text('Check GPS',
                      style: TextStyle(fontWeight: FontWeight.w700)),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                    backgroundColor: AppColors.redBg,
                    foregroundColor: AppColors.red,
                    side: const BorderSide(color: Color(0xFFFECACA)),
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16),
                    ),
                  ),
                  onPressed: _busy ? null : _regenerate,
                  icon: const Icon(Icons.refresh_rounded, size: 18),
                  label: const Text('Refresh QR',
                      style: TextStyle(fontWeight: FontWeight.w700)),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
