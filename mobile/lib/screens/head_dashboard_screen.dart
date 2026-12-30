import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../config/app_theme.dart';
import '../models/models.dart';
import '../services/api_service.dart';
import '../widgets/role_badge.dart';
import '../widgets/stage_widgets.dart';
import 'profile_screen.dart';

class HeadDashboardScreen extends StatefulWidget {
  final ApiService api;
  final VoidCallback onOpenScan;
  const HeadDashboardScreen({
    super.key,
    required this.api,
    required this.onOpenScan,
  });

  @override
  State<HeadDashboardScreen> createState() => _HeadDashboardScreenState();
}

class _HeadDashboardScreenState extends State<HeadDashboardScreen> {
  Map<String, dynamic>? _dash;
  bool _loading = true;
  bool _busy = false;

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

  void _msg(String text) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(text)));
  }

  Future<void> _startSession() async {
    final ctrl = TextEditingController();
    final title = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AppColors.surface,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
        title: const Text('Start Session',
            style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
        content: TextField(
          controller: ctrl,
          decoration: const InputDecoration(hintText: 'Session title'),
        ),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Cancel')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: AppColors.green),
            onPressed: () => Navigator.pop(ctx, ctrl.text.trim()),
            child: const Text('Start'),
          ),
        ],
      ),
    );
    if (title == null || title.isEmpty) return;
    setState(() => _busy = true);
    final res = await widget.api.startSession(title);
    if (mounted) {
      setState(() => _busy = false);
      _msg(res.ok ? 'Session started' : res.message);
      await _load();
    }
  }

  Future<void> _bulkOut(String sessionId) async {
    setState(() => _busy = true);
    final res = await widget.api.checkout(bulkAll: true, sessionId: sessionId);
    if (mounted) {
      setState(() => _busy = false);
      _msg(res.message);
      await _load();
    }
  }

  Future<void> _endSession(String sessionId) async {
    setState(() => _busy = true);
    final res = await widget.api.closeSession(sessionId);
    if (mounted) {
      setState(() => _busy = false);
      _msg(res.ok ? 'Session closed' : res.message);
      await _load();
    }
  }

  @override
  Widget build(BuildContext context) {
    final stats = (_dash?['stats'] as Map<String, dynamic>?) ?? {};
    final session = _dash?['activeSession'] as Map<String, dynamic>?;
    final checkIns = ((_dash?['checkInNotifications'] as List<dynamic>?) ?? [])
        .map((e) => FeedEvent.fromJson(e as Map<String, dynamic>))
        .toList();
    final checkOuts =
        ((_dash?['checkOutNotifications'] as List<dynamic>?) ?? [])
            .map((e) => FeedEvent.fromJson(e as Map<String, dynamic>))
            .toList();
    final depts = (_dash?['departmentBreakdown'] as List<dynamic>?) ?? [];
    final presentNow = (stats['presentNow'] as num?)?.toInt() ?? 0;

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
            const Text('Command', style: TextStyle(fontSize: 19)),
          ],
        ),
        actions: [
          IconButton(
            onPressed: widget.onOpenScan,
            icon: Container(
              padding: const EdgeInsets.all(7),
              decoration: BoxDecoration(
                color: AppColors.crimsonBg,
                borderRadius: BorderRadius.circular(11),
              ),
              child: const Icon(Icons.qr_code_scanner_rounded,
                  size: 19, color: AppColors.crimson),
            ),
          ),
          IconButton(
            onPressed: () => Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => ProfileScreen(api: widget.api)),
            ),
            icon: StageAvatar(
              name: widget.api.currentUser?.name ?? 'H',
              size: 32,
            ),
          ),
          const SizedBox(width: 6),
        ],
      ),
      body: RefreshIndicator(
        color: AppColors.crimson,
        onRefresh: _load,
        child: _loading
            ? const Center(
                child: CircularProgressIndicator(color: AppColors.crimson))
            : ListView(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
                children: [
                  // Stage Hero Live Session Control
                  StageHero(
                    accentColor:
                        session != null ? AppColors.green : AppColors.crimson,
                    padding: const EdgeInsets.all(18),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Container(
                              height: 8,
                              width: 8,
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                color: session != null
                                    ? const Color(0xFF34D399)
                                    : Colors.white38,
                              ),
                            ),
                            const SizedBox(width: 7),
                            Text(
                              session != null ? 'LIVE SESSION' : 'IDLE',
                              style: TextStyle(
                                fontSize: 10.5,
                                fontWeight: FontWeight.w800,
                                letterSpacing: 1.5,
                                color: session != null
                                    ? const Color(0xFF6EE7B7)
                                    : Colors.white60,
                              ),
                            ),
                            const Spacer(),
                            if (widget.api.activeArea != null)
                              Text(
                                '${widget.api.activeArea!.radiusMeters}m zone',
                                style: const TextStyle(
                                  fontSize: 10.5,
                                  fontFamily: 'monospace',
                                  color: AppColors.brassLight,
                                ),
                              ),
                          ],
                        ),
                        const SizedBox(height: 8),
                        Text(
                          session?['title']?.toString() ?? 'No active session',
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w800,
                            color: Colors.white,
                            letterSpacing: -0.3,
                          ),
                        ),
                        const SizedBox(height: 14),
                        Row(
                          children: session != null
                              ? [
                                  Expanded(
                                    child: FilledButton.icon(
                                      style: FilledButton.styleFrom(
                                        backgroundColor: AppColors.brass,
                                        foregroundColor: AppColors.ink,
                                        padding: const EdgeInsets.symmetric(
                                            vertical: 11),
                                      ),
                                      onPressed: _busy || presentNow == 0
                                          ? null
                                          : () => _bulkOut(session['id']),
                                      icon: const Icon(Icons.logout_rounded,
                                          size: 16),
                                      label: Text('Out All ($presentNow)',
                                          style: const TextStyle(fontSize: 12.5)),
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: FilledButton.icon(
                                      style: FilledButton.styleFrom(
                                        backgroundColor: AppColors.crimson,
                                        foregroundColor: Colors.white,
                                        padding: const EdgeInsets.symmetric(
                                            vertical: 11),
                                      ),
                                      onPressed: _busy
                                          ? null
                                          : () => _endSession(session['id']),
                                      icon: const Icon(
                                          Icons.stop_circle_rounded,
                                          size: 16),
                                      label: const Text('End',
                                          style: TextStyle(fontSize: 12.5)),
                                    ),
                                  ),
                                ]
                              : [
                                  Expanded(
                                    child: FilledButton.icon(
                                      style: FilledButton.styleFrom(
                                        backgroundColor: AppColors.green,
                                        foregroundColor: Colors.white,
                                        padding: const EdgeInsets.symmetric(
                                            vertical: 12),
                                      ),
                                      onPressed: _busy ? null : _startSession,
                                      icon: const Icon(Icons.play_arrow_rounded,
                                          size: 18),
                                      label: const Text('Start Session'),
                                    ),
                                  ),
                                ],
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),
                  // 2x2 Elevated KPIs
                  GridView.count(
                    crossAxisCount: 2,
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    mainAxisSpacing: 10,
                    crossAxisSpacing: 10,
                    childAspectRatio: 2.05,
                    children: [
                      _KpiTile(
                        label: 'Present',
                        value: '${stats['presentNow'] ?? 0}',
                        color: AppColors.green,
                        bg: AppColors.greenBg,
                        icon: Icons.verified_user_rounded,
                      ),
                      _KpiTile(
                        label: 'Auto-Exit',
                        value: '${stats['autoLoggedOutNow'] ?? 0}',
                        color: AppColors.red,
                        bg: AppColors.redBg,
                        icon: Icons.warning_amber_rounded,
                      ),
                      _KpiTile(
                        label: 'Logged Out',
                        value: '${stats['checkedOutNow'] ?? 0}',
                        color: AppColors.ink,
                        bg: AppColors.surfaceAlt,
                        icon: Icons.logout_rounded,
                      ),
                      _KpiTile(
                        label: 'Members',
                        value: '${stats['totalMembers'] ?? 0}',
                        color: AppColors.amberDark,
                        bg: AppColors.amberBg,
                        icon: Icons.groups_rounded,
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  // SIGNATURE TWO-COLUMN CHECK-IN & CHECK-OUT FEED
                  const Padding(
                    padding: EdgeInsets.symmetric(horizontal: 4, vertical: 6),
                    child: Text(
                      'LIVE ACTIVITY',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 1.4,
                        color: AppColors.muted,
                      ),
                    ),
                  ),
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        child: _FeedBoard(
                          title: 'Check-Ins',
                          count: checkIns.length,
                          headerBg: AppColors.greenBg,
                          borderColor: AppColors.greenBorder,
                          accent: AppColors.green,
                          icon: Icons.south_west_rounded,
                          events: checkIns,
                          isCheckIn: true,
                        ),
                      ),
                      const SizedBox(width: 9),
                      Expanded(
                        child: _FeedBoard(
                          title: 'Check-Outs',
                          count: checkOuts.length,
                          headerBg: AppColors.redBg,
                          borderColor: AppColors.redBorder,
                          accent: AppColors.red,
                          icon: Icons.north_east_rounded,
                          events: checkOuts,
                          isCheckIn: false,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  // By Role Bars
                  const Padding(
                    padding: EdgeInsets.symmetric(horizontal: 4, vertical: 6),
                    child: Text(
                      'BY ROLE',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 1.4,
                        color: AppColors.muted,
                      ),
                    ),
                  ),
                  StageCard(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      children: depts.map((raw) {
                        final d = raw as Map<String, dynamic>;
                        final total = (d['total'] as num?)?.toInt() ?? 0;
                        final present = (d['present'] as num?)?.toInt() ?? 0;
                        final pct = total > 0 ? present / total : 0.0;
                        final hex = (d['accentHex'] as String?) ?? '#141318';
                        final color = Color(
                          int.parse(hex.replaceFirst('#', '0xFF')),
                        );
                        return Padding(
                          padding: const EdgeInsets.only(bottom: 12),
                          child: Column(
                            children: [
                              Row(
                                mainAxisAlignment:
                                    MainAxisAlignment.spaceBetween,
                                children: [
                                  RoleBadge(
                                    department: d['key']?.toString() ?? 'SET',
                                    compact: true,
                                  ),
                                  Text(
                                    '$present / $total',
                                    style: const TextStyle(
                                      fontSize: 12,
                                      fontFamily: 'monospace',
                                      fontWeight: FontWeight.w800,
                                      color: AppColors.ink,
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 6),
                              ClipRRect(
                                borderRadius: BorderRadius.circular(999),
                                child: LinearProgressIndicator(
                                  value: pct,
                                  minHeight: 7,
                                  backgroundColor: AppColors.surfaceAlt,
                                  valueColor:
                                      AlwaysStoppedAnimation<Color>(color),
                                ),
                              ),
                            ],
                          ),
                        );
                      }).toList(),
                    ),
                  ),
                ],
              ),
      ),
    );
  }
}

class _KpiTile extends StatelessWidget {
  final String label;
  final String value;
  final Color color;
  final Color bg;
  final IconData icon;

  const _KpiTile({
    required this.label,
    required this.value,
    required this.color,
    required this.bg,
    required this.icon,
  });

  @override
  Widget build(BuildContext context) {
    return StageCard(
      radius: 20,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
      child: Row(
        children: [
          Container(
            height: 40,
            width: 40,
            decoration: BoxDecoration(
              color: bg,
              borderRadius: BorderRadius.circular(13),
            ),
            child: Icon(icon, size: 20, color: color),
          ),
          const SizedBox(width: 11),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Text(
                value,
                style: TextStyle(
                  fontSize: 22,
                  fontWeight: FontWeight.w800,
                  height: 1.05,
                  color: color,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                label,
                style: const TextStyle(
                  fontSize: 10.5,
                  fontWeight: FontWeight.w600,
                  color: AppColors.muted,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _FeedBoard extends StatelessWidget {
  final String title;
  final int count;
  final Color headerBg;
  final Color borderColor;
  final Color accent;
  final IconData icon;
  final List<FeedEvent> events;
  final bool isCheckIn;

  const _FeedBoard({
    required this.title,
    required this.count,
    required this.headerBg,
    required this.borderColor,
    required this.accent,
    required this.icon,
    required this.events,
    required this.isCheckIn,
  });

  @override
  Widget build(BuildContext context) {
    final fmt = DateFormat.Hm();
    return StageCard(
      radius: 20,
      borderColor: borderColor,
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 9),
            color: headerBg,
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Row(
                  children: [
                    Icon(icon, size: 15, color: accent),
                    const SizedBox(width: 4),
                    Text(
                      title,
                      style: TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w800,
                        color: accent,
                      ),
                    ),
                  ],
                ),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                  decoration: BoxDecoration(
                    color: accent,
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(
                    '$count',
                    style: const TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w800,
                      color: Colors.white,
                    ),
                  ),
                ),
              ],
            ),
          ),
          if (events.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 20),
              child: Text(
                'None',
                style: TextStyle(fontSize: 11, color: AppColors.hint),
              ),
            )
          else
            ...events.take(8).map(
                  (e) => Container(
                    width: double.infinity,
                    padding: const EdgeInsets.symmetric(
                        horizontal: 10, vertical: 9),
                    decoration: const BoxDecoration(
                      border: Border(
                        top: BorderSide(color: Color(0xFFEFEDE7)),
                      ),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Expanded(
                              child: Text(
                                e.userName.split(' ').first,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w800,
                                  color: AppColors.ink,
                                ),
                              ),
                            ),
                            Text(
                              fmt.format(e.createdAt),
                              style: const TextStyle(
                                fontSize: 9.5,
                                fontFamily: 'monospace',
                                color: AppColors.hint,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 4),
                        RoleBadge(
                          department: e.department,
                          showIcon: false,
                          compact: true,
                        ),
                        const SizedBox(height: 3),
                        Text(
                          isCheckIn
                              ? (e.distanceMeters != null
                                  ? '${e.distanceMeters}m'
                                  : 'OK')
                              : (e.eventType == 'AUTO_LOGOUT'
                                  ? 'Auto ${e.distanceMeters ?? ''}m'
                                  : e.eventType == 'REJECTED_OUTSIDE'
                                      ? 'Blocked'
                                      : 'Out'),
                          style: TextStyle(
                            fontSize: 10,
                            fontWeight: FontWeight.w700,
                            color: isCheckIn
                                ? AppColors.green
                                : (e.eventType == 'CHECK_OUT'
                                    ? AppColors.muted
                                    : AppColors.red),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
        ],
      ),
    );
  }
}
