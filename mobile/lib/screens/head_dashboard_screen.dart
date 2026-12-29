import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../config/app_theme.dart';
import '../models/models.dart';
import '../services/api_service.dart';
import '../widgets/role_badge.dart';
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
        title: const Text('Start Session', style: TextStyle(fontSize: 16)),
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
        title: const Text('Command Center'),
        actions: [
          IconButton(
            icon: const Icon(Icons.qr_code_scanner_rounded,
                color: AppColors.crimson),
            onPressed: widget.onOpenScan,
          ),
          IconButton(
            icon: const Icon(Icons.person_outline_rounded),
            onPressed: () => Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => ProfileScreen(api: widget.api)),
            ),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: _loading
            ? const Center(child: CircularProgressIndicator())
            : ListView(
                padding: const EdgeInsets.all(14),
                children: [
                  // Session Bar
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(14),
                      child: Row(
                        children: [
                          Container(
                            height: 10,
                            width: 10,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: session != null
                                  ? AppColors.green
                                  : Colors.grey,
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  session != null
                                      ? 'LIVE SESSION'
                                      : 'NO SESSION',
                                  style: const TextStyle(
                                    fontSize: 10,
                                    fontWeight: FontWeight.w800,
                                    color: AppColors.muted,
                                  ),
                                ),
                                Text(
                                  session?['title']?.toString() ?? 'Idle',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 14,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          if (session != null) ...[
                            IconButton(
                              tooltip: 'Out All',
                              onPressed: _busy || presentNow == 0
                                  ? null
                                  : () => _bulkOut(session['id']),
                              icon: const Icon(Icons.logout_rounded,
                                  color: Color(0xFFB45309)),
                            ),
                            IconButton(
                              tooltip: 'End',
                              onPressed: _busy
                                  ? null
                                  : () => _endSession(session['id']),
                              icon: const Icon(Icons.stop_circle_rounded,
                                  color: AppColors.red),
                            ),
                          ] else
                            FilledButton.icon(
                              style: FilledButton.styleFrom(
                                backgroundColor: AppColors.green,
                                padding: const EdgeInsets.symmetric(
                                    horizontal: 12, vertical: 8),
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(12),
                                ),
                              ),
                              onPressed: _busy ? null : _startSession,
                              icon: const Icon(Icons.play_arrow_rounded,
                                  size: 16),
                              label: const Text('Start',
                                  style: TextStyle(fontSize: 12)),
                            ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  // 2x2 KPI Grid
                  GridView.count(
                    crossAxisCount: 2,
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    mainAxisSpacing: 10,
                    crossAxisSpacing: 10,
                    childAspectRatio: 2.1,
                    children: [
                      _KpiCard(
                        label: 'Present',
                        value: '${stats['presentNow'] ?? 0}',
                        color: AppColors.green,
                        icon: Icons.verified_user_rounded,
                      ),
                      _KpiCard(
                        label: 'Auto-Exit',
                        value: '${stats['autoLoggedOutNow'] ?? 0}',
                        color: AppColors.red,
                        icon: Icons.warning_amber_rounded,
                      ),
                      _KpiCard(
                        label: 'Logged Out',
                        value: '${stats['checkedOutNow'] ?? 0}',
                        color: AppColors.ink,
                        icon: Icons.logout_rounded,
                      ),
                      _KpiCard(
                        label: 'Members',
                        value: '${stats['totalMembers'] ?? 0}',
                        color: const Color(0xFF4338CA),
                        icon: Icons.groups_rounded,
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  // TWO-COLUMN CHECK-IN & CHECK-OUT NOTIFICATIONS
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        child: _FeedColumn(
                          title: 'Check-Ins',
                          count: checkIns.length,
                          headerBg: AppColors.greenBg,
                          accent: AppColors.green,
                          icon: Icons.south_west_rounded,
                          events: checkIns,
                          isCheckIn: true,
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: _FeedColumn(
                          title: 'Check-Outs',
                          count: checkOuts.length,
                          headerBg: AppColors.redBg,
                          accent: AppColors.red,
                          icon: Icons.north_east_rounded,
                          events: checkOuts,
                          isCheckIn: false,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  // By Role Progress Bars
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'By Role',
                            style: TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          const SizedBox(height: 12),
                          ...depts.map((raw) {
                            final d = raw as Map<String, dynamic>;
                            final total = (d['total'] as num?)?.toInt() ?? 0;
                            final present = (d['present'] as num?)?.toInt() ?? 0;
                            final pct = total > 0 ? present / total : 0.0;
                            final hex = (d['accentHex'] as String?) ?? '#16161B';
                            final color = Color(
                              int.parse(hex.replaceFirst('#', '0xFF')),
                            );
                            return Padding(
                              padding: const EdgeInsets.only(bottom: 10),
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
                                        '$present/$total',
                                        style: const TextStyle(
                                          fontSize: 12,
                                          fontWeight: FontWeight.w800,
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 5),
                                  ClipRRect(
                                    borderRadius: BorderRadius.circular(999),
                                    child: LinearProgressIndicator(
                                      value: pct,
                                      minHeight: 6,
                                      backgroundColor: const Color(0xFFF1F0EB),
                                      valueColor:
                                          AlwaysStoppedAnimation<Color>(color),
                                    ),
                                  ),
                                ],
                              ),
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

class _KpiCard extends StatelessWidget {
  final String label;
  final String value;
  final Color color;
  final IconData icon;

  const _KpiCard({
    required this.label,
    required this.value,
    required this.color,
    required this.icon,
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  label,
                  style: const TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    color: AppColors.muted,
                  ),
                ),
                Icon(icon, size: 16, color: color),
              ],
            ),
            const SizedBox(height: 4),
            Text(
              value,
              style: TextStyle(
                fontSize: 24,
                fontWeight: FontWeight.w800,
                color: color,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _FeedColumn extends StatelessWidget {
  final String title;
  final int count;
  final Color headerBg;
  final Color accent;
  final IconData icon;
  final List<FeedEvent> events;
  final bool isCheckIn;

  const _FeedColumn({
    required this.title,
    required this.count,
    required this.headerBg,
    required this.accent,
    required this.icon,
    required this.events,
    required this.isCheckIn,
  });

  @override
  Widget build(BuildContext context) {
    final fmt = DateFormat.Hm();
    return Card(
      clipBehavior: Clip.antiAlias,
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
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
                        fontSize: 12,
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
              padding: EdgeInsets.all(16),
              child: Text(
                'None',
                style: TextStyle(fontSize: 11, color: AppColors.muted),
              ),
            )
          else
            ...events.take(8).map(
                  (e) => Container(
                    width: double.infinity,
                    padding: const EdgeInsets.symmetric(
                        horizontal: 10, vertical: 8),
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
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                            ),
                            Text(
                              fmt.format(e.createdAt),
                              style: const TextStyle(
                                fontSize: 10,
                                fontFamily: 'monospace',
                                color: AppColors.muted,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 3),
                        Row(
                          children: [
                            RoleBadge(
                              department: e.department,
                              showIcon: false,
                              compact: true,
                            ),
                          ],
                        ),
                        const SizedBox(height: 2),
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
                            fontWeight: FontWeight.w600,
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
