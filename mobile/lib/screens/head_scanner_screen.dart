import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import '../config/app_theme.dart';
import '../models/models.dart';
import '../services/api_service.dart';
import '../services/location_helper.dart';
import '../widgets/role_badge.dart';
import '../widgets/stage_widgets.dart';

class HeadScannerScreen extends StatefulWidget {
  final ApiService api;
  const HeadScannerScreen({super.key, required this.api});

  @override
  State<HeadScannerScreen> createState() => _HeadScannerScreenState();
}

class _HeadScannerScreenState extends State<HeadScannerScreen> {
  final _tokenCtrl = TextEditingController();
  MobileScannerController? _camCtrl;
  bool _cameraOn = false;
  bool _busy = false;
  String _gpsMode = 'MEMBER_LAST';
  String _scanMode = 'AUTO';
  List<MemberListItem> _members = [];
  String? _lastResult;
  bool _lastOk = true;
  DateTime _lastScanAt = DateTime.fromMillisecondsSinceEpoch(0);

  @override
  void initState() {
    super.initState();
    _loadMembers();
  }

  @override
  void dispose() {
    _camCtrl?.dispose();
    _tokenCtrl.dispose();
    super.dispose();
  }

  void _toggleCamera() {
    if (_cameraOn) {
      _camCtrl?.dispose();
      _camCtrl = null;
      setState(() => _cameraOn = false);
    } else {
      _camCtrl = MobileScannerController(
        detectionSpeed: DetectionSpeed.noDuplicates,
        facing: CameraFacing.back,
        formats: const [BarcodeFormat.qrCode],
        torchEnabled: false,
      );
      setState(() => _cameraOn = true);
    }
  }

  void _restartCamera() {
    _camCtrl?.dispose();
    setState(() {
      _camCtrl = MobileScannerController(
        detectionSpeed: DetectionSpeed.noDuplicates,
        facing: CameraFacing.back,
        formats: const [BarcodeFormat.qrCode],
        torchEnabled: false,
      );
      _cameraOn = true;
    });
  }

  Future<void> _loadMembers() async {
    final res = await widget.api.getMembers();
    if (!mounted || !res.ok) return;
    final list = (res.data['members'] as List<dynamic>? ?? [])
        .map((e) => MemberListItem.fromJson(e as Map<String, dynamic>))
        .where((m) => !m.user.isHead)
        .toList();
    setState(() => _members = list);
  }

  Future<void> _processQr(String raw) async {
    if (_busy || raw.trim().isEmpty) return;
    setState(() => _busy = true);
    final area = widget.api.activeArea;

    double? lat;
    double? lng;
    bool useLast = false;

    if (_gpsMode == 'MEMBER_LAST') {
      useLast = true;
    } else if (_gpsMode == 'SIM_IN' && area != null) {
      final p = ApiService.offsetMeters(area.latitude, area.longitude, 15, -10);
      lat = p['lat'];
      lng = p['lng'];
    } else if (_gpsMode == 'SIM_OUT' && area != null) {
      final p = ApiService.offsetMeters(
          area.latitude, area.longitude, area.radiusMeters + 60, 30);
      lat = p['lat'];
      lng = p['lng'];
    } else if (_gpsMode == 'LIVE') {
      final loc = await LocationHelper.getCurrentPosition();
      if (loc.position != null) {
        lat = loc.position!.latitude;
        lng = loc.position!.longitude;
      } else {
        if (!mounted) return;
        setState(() {
          _busy = false;
          _lastOk = false;
          _lastResult = loc.error ?? 'GPS unavailable';
        });
        return;
      }
    }

    final res = await widget.api.scanQr(
      qrRaw: raw.trim(),
      mode: _scanMode,
      memberLat: lat,
      memberLng: lng,
      useMemberLastLocation: useLast,
    );

    if (!mounted) return;
    setState(() {
      _busy = false;
      _lastOk = res.ok;
      _lastResult = res.message;
      _tokenCtrl.clear();
    });
    await _loadMembers();
  }

  @override
  Widget build(BuildContext context) {
    final area = widget.api.activeArea;
    return Scaffold(
      appBar: AppBar(
        title: const Text('Scan QR'),
        actions: [
          if (area != null)
            Padding(
              padding: const EdgeInsets.only(right: 14),
              child: Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(color: AppColors.border),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.location_on_rounded,
                        size: 13, color: AppColors.crimson),
                    const SizedBox(width: 4),
                    Text(
                      '${area.radiusMeters}m',
                      style: const TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w800,
                        color: AppColors.ink,
                      ),
                    ),
                  ],
                ),
              ),
            ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
        children: [
          if (_lastResult != null) ...[
            Container(
              padding: const EdgeInsets.all(13),
              margin: const EdgeInsets.only(bottom: 12),
              decoration: BoxDecoration(
                color: _lastOk ? AppColors.greenBg : AppColors.redBg,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: _lastOk ? AppColors.greenBorder : AppColors.redBorder,
                ),
              ),
              child: Row(
                children: [
                  Icon(
                    _lastOk ? Icons.check_circle_rounded : Icons.cancel_rounded,
                    color: _lastOk ? AppColors.green : AppColors.red,
                  ),
                  const SizedBox(width: 9),
                  Expanded(
                    child: Text(
                      _lastResult!,
                      style: TextStyle(
                        fontSize: 12.5,
                        fontWeight: FontWeight.w700,
                        color: _lastOk ? AppColors.green : AppColors.red,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
          // Mode Controls
          StageCard(
            padding: const EdgeInsets.all(12),
            child: Row(
              children: [
                Expanded(
                  child: DropdownButtonFormField<String>(
                    initialValue: _scanMode,
                    isExpanded: true,
                    decoration: const InputDecoration(
                      labelText: 'Mode',
                      contentPadding:
                          EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                    ),
                    items: const [
                      DropdownMenuItem(value: 'AUTO', child: Text('Auto')),
                      DropdownMenuItem(
                          value: 'CHECK_IN', child: Text('Check In')),
                      DropdownMenuItem(
                          value: 'CHECK_OUT', child: Text('Log Out')),
                    ],
                    onChanged: (v) {
                      if (v != null) setState(() => _scanMode = v);
                    },
                  ),
                ),
                const SizedBox(width: 9),
                Expanded(
                  child: DropdownButtonFormField<String>(
                    initialValue: _gpsMode,
                    isExpanded: true,
                    decoration: const InputDecoration(
                      labelText: 'GPS Check',
                      contentPadding:
                          EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                    ),
                    items: const [
                      DropdownMenuItem(
                          value: 'MEMBER_LAST', child: Text('Member GPS')),
                      DropdownMenuItem(value: 'LIVE', child: Text('My GPS')),
                      DropdownMenuItem(
                          value: 'SIM_IN', child: Text('Test Inside')),
                      DropdownMenuItem(
                          value: 'SIM_OUT', child: Text('Test Outside')),
                    ],
                    onChanged: (v) {
                      if (v != null) setState(() => _gpsMode = v);
                    },
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          // Camera Viewfinder Card with Corner Reticle
          StageCard(
            radius: 24,
            child: Column(
              children: [
                SizedBox(
                  height: 245,
                  width: double.infinity,
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      if (_cameraOn && _camCtrl != null)
                        MobileScanner(
                          controller: _camCtrl!,
                          errorBuilder: (context, error) {
                            final denied = error.errorCode ==
                                MobileScannerErrorCode.permissionDenied;
                            final detail = error.errorDetails?.message;
                            return Container(
                              color: AppColors.ink,
                              padding: const EdgeInsets.all(20),
                              alignment: Alignment.center,
                              child: Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  const Icon(Icons.no_photography_rounded,
                                      color: Colors.white70, size: 38),
                                  const SizedBox(height: 8),
                                  Text(
                                    denied
                                        ? 'Allow Camera permission in Settings'
                                        : 'Camera error: ${error.errorCode.name}${detail != null && detail.isNotEmpty ? '\n$detail' : ''}',
                                    textAlign: TextAlign.center,
                                    style: const TextStyle(
                                      color: Colors.white,
                                      fontSize: 12,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                  const SizedBox(height: 8),
                                  Wrap(
                                    spacing: 8,
                                    alignment: WrapAlignment.center,
                                    children: [
                                      TextButton(
                                        onPressed: _restartCamera,
                                        child: const Text('Retry',
                                            style: TextStyle(
                                                color: Colors.white)),
                                      ),
                                      if (denied)
                                        TextButton(
                                          onPressed: Geolocator.openAppSettings,
                                          child: const Text('Open Settings',
                                              style: TextStyle(
                                                  color: AppColors.brass)),
                                        ),
                                    ],
                                  ),
                                ],
                              ),
                            );
                          },
                          onDetect: (capture) {
                            final now = DateTime.now();
                            if (now.difference(_lastScanAt).inMilliseconds <
                                2500) {
                              return;
                            }
                            final code =
                                capture.barcodes.firstOrNull?.rawValue;
                            if (code != null && code.isNotEmpty) {
                              _lastScanAt = now;
                              _processQr(code);
                            }
                          },
                        )
                      else
                        Container(
                          decoration: const BoxDecoration(
                            gradient: LinearGradient(
                              begin: Alignment.topLeft,
                              end: Alignment.bottomRight,
                              colors: [AppColors.ink, AppColors.inkSoft],
                            ),
                          ),
                          alignment: Alignment.center,
                          child: const Icon(Icons.qr_code_scanner_rounded,
                              color: Colors.white24, size: 70),
                        ),
                      // Subtle brass reticle corners
                      Center(
                        child: IgnorePointer(
                          child: CustomPaint(
                            size: const Size(156, 156),
                            painter: _ReticlePainter(
                              color: _cameraOn
                                  ? AppColors.brass
                                  : Colors.white30,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.all(12),
                  child: SizedBox(
                    width: double.infinity,
                    height: 46,
                    child: FilledButton.icon(
                      style: FilledButton.styleFrom(
                        backgroundColor:
                            _cameraOn ? AppColors.red : AppColors.ink,
                        foregroundColor: Colors.white,
                      ),
                      onPressed: _toggleCamera,
                      icon: Icon(
                        _cameraOn
                            ? Icons.videocam_off_rounded
                            : Icons.videocam_rounded,
                        size: 18,
                        color: _cameraOn ? Colors.white : AppColors.brass,
                      ),
                      label: Text(_cameraOn ? 'Stop Camera' : 'Open Camera'),
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          // Manual Token
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _tokenCtrl,
                  decoration: const InputDecoration(
                    hintText: 'Token or Student ID',
                    prefixIcon: Icon(Icons.qr_code_2_rounded, size: 20),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              SizedBox(
                height: 52,
                child: FilledButton(
                  style: FilledButton.styleFrom(
                    backgroundColor: AppColors.crimson,
                    padding: const EdgeInsets.symmetric(horizontal: 20),
                  ),
                  onPressed: _busy ? null : () => _processQr(_tokenCtrl.text),
                  child: const Text('Scan'),
                ),
              ),
            ],
          ),
          const SizedBox(height: 18),
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 4, vertical: 6),
            child: Text(
              'QUICK SCAN',
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w800,
                letterSpacing: 1.4,
                color: AppColors.muted,
              ),
            ),
          ),
          ..._members.map((m) {
            final isIn = m.currentStatus == 'CHECKED_IN';
            return Padding(
              padding: const EdgeInsets.only(bottom: 9),
              child: StageCard(
                radius: 18,
                padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
                child: Row(
                  children: [
                    StageAvatar(name: m.user.name, size: 40),
                    const SizedBox(width: 11),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            m.user.name,
                            style: const TextStyle(
                              fontSize: 13.5,
                              fontWeight: FontWeight.w800,
                              color: AppColors.ink,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Wrap(
                            spacing: 6,
                            crossAxisAlignment: WrapCrossAlignment.center,
                            children: [
                              RoleBadge(
                                  department: m.user.department, compact: true),
                              Text(
                                '${m.user.isInsideZone ? 'In' : 'Out'} · ${m.user.lastDistanceM ?? '—'}m',
                                style: TextStyle(
                                  fontSize: 10.5,
                                  fontWeight: FontWeight.w700,
                                  color: m.user.isInsideZone
                                      ? AppColors.green
                                      : AppColors.red,
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                    FilledButton(
                      style: FilledButton.styleFrom(
                        backgroundColor:
                            isIn ? AppColors.amberDark : AppColors.ink,
                        foregroundColor: Colors.white,
                        minimumSize: const Size(56, 36),
                        padding: const EdgeInsets.symmetric(horizontal: 12),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(11),
                        ),
                      ),
                      onPressed:
                          _busy ? null : () => _processQr(m.user.qrToken),
                      child: Text(isIn ? 'Out' : 'In',
                          style: const TextStyle(fontSize: 12)),
                    ),
                  ],
                ),
              ),
            );
          }),
        ],
      ),
    );
  }
}

class _ReticlePainter extends CustomPainter {
  final Color color;
  _ReticlePainter({required this.color});

  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()
      ..color = color
      ..strokeWidth = 3.2
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;

    const len = 24.0;
    final w = size.width;
    final h = size.height;

    canvas.drawLine(const Offset(0, len), Offset.zero, p);
    canvas.drawLine(Offset.zero, const Offset(len, 0), p);
    canvas.drawLine(Offset(w - len, 0), Offset(w, 0), p);
    canvas.drawLine(Offset(w, 0), Offset(w, len), p);
    canvas.drawLine(Offset(0, h - len), Offset(0, h), p);
    canvas.drawLine(Offset(0, h), Offset(len, h), p);
    canvas.drawLine(Offset(w - len, h), Offset(w, h), p);
    canvas.drawLine(Offset(w, h - len), Offset(w, h), p);
  }

  @override
  bool shouldRepaint(covariant _ReticlePainter oldDelegate) =>
      oldDelegate.color != color;
}
