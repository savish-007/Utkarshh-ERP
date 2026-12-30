import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:geolocator/geolocator.dart';
import 'package:latlong2/latlong.dart';
import '../config/app_theme.dart';
import '../models/models.dart';
import '../services/api_service.dart';
import '../services/location_helper.dart';
import '../widgets/role_badge.dart';
import '../widgets/stage_widgets.dart';

class HeadMapScreen extends StatefulWidget {
  final ApiService api;
  const HeadMapScreen({super.key, required this.api});

  @override
  State<HeadMapScreen> createState() => _HeadMapScreenState();
}

class _HeadMapScreenState extends State<HeadMapScreen> {
  final _mapCtrl = MapController();
  late TextEditingController _nameCtrl;
  late TextEditingController _buildingCtrl;
  double _lat = 19.07609;
  double _lng = 72.877426;
  double _radius = 75;
  bool _autoLogout = true;
  bool _saving = false;
  List<MemberListItem> _members = [];

  @override
  void initState() {
    super.initState();
    final a = widget.api.activeArea;
    _nameCtrl = TextEditingController(text: a?.name ?? 'Main Auditorium');
    _buildingCtrl = TextEditingController(text: a?.building ?? 'Block B');
    if (a != null) {
      _lat = a.latitude;
      _lng = a.longitude;
      _radius = a.radiusMeters.toDouble();
      _autoLogout = a.autoLogoutEnabled;
    }
    _load();
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _buildingCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final areaRes = await widget.api.getArea();
    final memRes = await widget.api.getMembers();
    if (!mounted) return;
    if (areaRes.ok && areaRes.data['area'] != null) {
      final a = PracticeArea.fromJson(areaRes.data['area']);
      _nameCtrl.text = a.name;
      _buildingCtrl.text = a.building;
      _lat = a.latitude;
      _lng = a.longitude;
      _radius = a.radiusMeters.toDouble();
      _autoLogout = a.autoLogoutEnabled;
    }
    if (memRes.ok) {
      _members = (memRes.data['members'] as List<dynamic>? ?? [])
          .map((e) => MemberListItem.fromJson(e as Map<String, dynamic>))
          .where((m) => !m.user.isHead)
          .toList();
    }
    setState(() {});
  }

  void _msg(String text, {SnackBarAction? action}) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(text), action: action));
  }

  Future<void> _pinMyGps() async {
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
    setState(() {
      _lat = double.parse(loc.position!.latitude.toStringAsFixed(6));
      _lng = double.parse(loc.position!.longitude.toStringAsFixed(6));
    });
    _mapCtrl.move(LatLng(_lat, _lng), 17);
    _msg('Pinned to GPS');
  }

  Future<void> _save() async {
    setState(() => _saving = true);
    final res = await widget.api.saveArea({
      'name': _nameCtrl.text.trim(),
      'building': _buildingCtrl.text.trim(),
      'latitude': _lat,
      'longitude': _lng,
      'radiusMeters': _radius.round(),
      'autoLogoutEnabled': _autoLogout,
    });
    if (!mounted) return;
    setState(() => _saving = false);
    _msg(res.ok ? 'Area saved (${_radius.round()}m)' : res.message);
    await _load();
  }

  Future<void> _moveMember(MemberListItem m, bool outside) async {
    final pos = outside
        ? ApiService.offsetMeters(_lat, _lng, _radius + 55, 35)
        : ApiService.offsetMeters(_lat, _lng, 12, -10);
    final res = await widget.api.locationPing(
      userId: m.user.id,
      lat: pos['lat']!,
      lng: pos['lng']!,
      isSimulated: true,
    );
    if (!mounted) return;
    if (res.ok) {
      _msg(res.data['autoLoggedOut'] == true
          ? '${m.user.name} auto-logged out!'
          : '${m.user.name} moved ${outside ? 'out' : 'in'}');
      await _load();
    }
  }

  @override
  Widget build(BuildContext context) {
    final center = LatLng(_lat, _lng);

    return Scaffold(
      appBar: AppBar(title: const Text('Area Map')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
        children: [
          StageCard(
            radius: 24,
            child: SizedBox(
              height: 290,
              child: Stack(
                children: [
                  FlutterMap(
                    mapController: _mapCtrl,
                    options: MapOptions(
                      initialCenter: center,
                      initialZoom: 17,
                      onTap: (_, latLng) {
                        setState(() {
                          _lat =
                              double.parse(latLng.latitude.toStringAsFixed(6));
                          _lng =
                              double.parse(latLng.longitude.toStringAsFixed(6));
                        });
                      },
                    ),
                    children: [
                      TileLayer(
                        urlTemplate:
                            'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                        userAgentPackageName: 'edu.college.stagetrack',
                      ),
                      CircleLayer(
                        circles: [
                          CircleMarker(
                            point: center,
                            radius: _radius,
                            useRadiusInMeter: true,
                            color: AppColors.crimson.withValues(alpha: 0.14),
                            borderColor: AppColors.crimson,
                            borderStrokeWidth: 2.5,
                          ),
                        ],
                      ),
                      MarkerLayer(
                        markers: [
                          Marker(
                            point: center,
                            width: 22,
                            height: 22,
                            child: Container(
                              decoration: BoxDecoration(
                                color: AppColors.ink,
                                shape: BoxShape.circle,
                                border: Border.all(
                                    color: AppColors.brass, width: 3),
                              ),
                            ),
                          ),
                          ..._members
                              .where((m) =>
                                  m.user.lastLat != null &&
                                  m.user.lastLng != null)
                              .map((m) {
                            final isIn = m.currentStatus == 'CHECKED_IN';
                            final col = isIn
                                ? AppColors.green
                                : (!m.user.isInsideZone
                                    ? AppColors.red
                                    : Colors.blueGrey);
                            return Marker(
                              point: LatLng(m.user.lastLat!, m.user.lastLng!),
                              width: 14,
                              height: 14,
                              child: Container(
                                decoration: BoxDecoration(
                                  color: col,
                                  shape: BoxShape.circle,
                                  border: Border.all(
                                      color: Colors.white, width: 2),
                                ),
                              ),
                            );
                          }),
                        ],
                      ),
                    ],
                  ),
                  // Floating Radius Chip
                  Positioned(
                    left: 12,
                    top: 12,
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 10, vertical: 5),
                      decoration: BoxDecoration(
                        color: AppColors.ink.withValues(alpha: 0.9),
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        '${_radius.round()}m zone',
                        style: const TextStyle(
                          color: AppColors.brassLight,
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ),
                  // Floating Pin GPS Button
                  Positioned(
                    right: 12,
                    bottom: 12,
                    child: FloatingActionButton.small(
                      heroTag: 'pin_gps_fab',
                      backgroundColor: AppColors.ink,
                      foregroundColor: AppColors.brass,
                      onPressed: _pinMyGps,
                      child: const Icon(Icons.my_location_rounded, size: 19),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 14),
          StageCard(
            padding: const EdgeInsets.all(16),
            child: Column(
              children: [
                TextField(
                  controller: _nameCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Area Name',
                    prefixIcon: Icon(Icons.place_outlined, size: 20),
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _buildingCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Building',
                    prefixIcon: Icon(Icons.apartment_rounded, size: 20),
                  ),
                ),
                const SizedBox(height: 12),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text('Radius',
                        style: TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w700,
                            color: AppColors.muted)),
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 9, vertical: 3),
                      decoration: BoxDecoration(
                        color: AppColors.crimsonBg,
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text('${_radius.round()}m',
                          style: const TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w800,
                              color: AppColors.crimson)),
                    ),
                  ],
                ),
                Slider(
                  value: _radius.clamp(20, 500),
                  min: 20,
                  max: 500,
                  divisions: 48,
                  activeColor: AppColors.crimson,
                  inactiveColor: AppColors.border,
                  onChanged: (v) => setState(() => _radius = v),
                ),
                SwitchListTile(
                  dense: true,
                  activeThumbColor: AppColors.crimson,
                  contentPadding: EdgeInsets.zero,
                  title: const Text('Auto-Logout on Exit',
                      style: TextStyle(
                          fontSize: 13, fontWeight: FontWeight.w700)),
                  value: _autoLogout,
                  onChanged: (v) => setState(() => _autoLogout = v),
                ),
                const SizedBox(height: 6),
                SizedBox(
                  width: double.infinity,
                  height: 48,
                  child: FilledButton.icon(
                    style: FilledButton.styleFrom(
                      backgroundColor: AppColors.crimson,
                      foregroundColor: Colors.white,
                    ),
                    onPressed: _saving ? null : _save,
                    icon: const Icon(Icons.save_rounded, size: 18),
                    label: Text(_saving ? 'Saving...' : 'Save Area'),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 4, vertical: 6),
            child: Text(
              'LIVE ZONE',
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w800,
                letterSpacing: 1.4,
                color: AppColors.muted,
              ),
            ),
          ),
          ..._members.map((m) => Padding(
                padding: const EdgeInsets.only(bottom: 9),
                child: StageCard(
                  radius: 18,
                  padding: const EdgeInsets.fromLTRB(12, 10, 8, 10),
                  child: Row(
                    children: [
                      StageAvatar(name: m.user.name, size: 38),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(m.user.name,
                                style: const TextStyle(
                                    fontSize: 13, fontWeight: FontWeight.w800)),
                            const SizedBox(height: 3),
                            Wrap(
                              spacing: 6,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              children: [
                                RoleBadge(
                                    department: m.user.department,
                                    compact: true),
                                Text(
                                  '${m.user.lastDistanceM ?? '—'}m',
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
                      TextButton(
                        onPressed: () => _moveMember(m, false),
                        child: const Text('In',
                            style: TextStyle(
                                color: AppColors.green,
                                fontWeight: FontWeight.w800)),
                      ),
                      TextButton(
                        onPressed: () => _moveMember(m, true),
                        child: const Text('Out',
                            style: TextStyle(
                                color: AppColors.red,
                                fontWeight: FontWeight.w800)),
                      ),
                    ],
                  ),
                ),
              )),
        ],
      ),
    );
  }
}
