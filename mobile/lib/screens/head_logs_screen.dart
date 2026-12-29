import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../config/app_theme.dart';
import '../config/departments.dart';
import '../models/models.dart';
import '../services/api_service.dart';
import '../widgets/role_badge.dart';

class HeadLogsScreen extends StatefulWidget {
  final ApiService api;
  const HeadLogsScreen({super.key, required this.api});

  @override
  State<HeadLogsScreen> createState() => _HeadLogsScreenState();
}

class _HeadLogsScreenState extends State<HeadLogsScreen> {
  String _tab = 'LEDGER'; // LEDGER | AUDIT
  List<dynamic> _records = [];
  List<FeedEvent> _events = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final res = await widget.api.getAttendanceLogs();
    if (!mounted) return;
    setState(() {
      _loading = false;
      if (res.ok) {
        _records = (res.data['records'] as List<dynamic>?) ?? [];
        _events = ((res.data['events'] as List<dynamic>?) ?? [])
            .map((e) => FeedEvent.fromJson(e as Map<String, dynamic>))
            .toList();
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final fmt = DateFormat('dd MMM HH:mm');
    return Scaffold(
      appBar: AppBar(title: const Text('Logs')),
      body: RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.all(14),
          children: [
            SegmentedButton<String>(
              segments: [
                ButtonSegment(
                  value: 'LEDGER',
                  label: Text('Attendance (${_records.length})'),
                ),
                ButtonSegment(
                  value: 'AUDIT',
                  label: Text('Audit (${_events.length})'),
                ),
              ],
              selected: {_tab},
              onSelectionChanged: (s) => setState(() => _tab = s.first),
            ),
            const SizedBox(height: 12),
            if (_loading)
              const Center(
                child: Padding(
                  padding: EdgeInsets.all(24),
                  child: CircularProgressIndicator(),
                ),
              )
            else if (_tab == 'LEDGER')
              ..._records.take(40).map((raw) {
                final r = raw as Map<String, dynamic>;
                final u = r['user'] as Map<String, dynamic>? ?? {};
                final s = r['session'] as Map<String, dynamic>? ?? {};
                final st = r['status']?.toString() ?? '';
                return Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Card(
                    child: ListTile(
                      title: Text(
                        u['name']?.toString() ?? 'Member',
                        style: const TextStyle(
                            fontSize: 13.5, fontWeight: FontWeight.w700),
                      ),
                      subtitle: Padding(
                        padding: const EdgeInsets.only(top: 4),
                        child: Wrap(
                          spacing: 6,
                          runSpacing: 4,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          children: [
                            RoleBadge(
                              department: r['department']?.toString() ?? 'SET',
                              compact: true,
                            ),
                            Text(
                              '${s['date'] ?? ''} · ${formatDuration((r['durationMins'] as num?)?.toInt())}',
                              style: const TextStyle(
                                  fontSize: 11, color: AppColors.muted),
                            ),
                          ],
                        ),
                      ),
                      trailing: Text(
                        formatStatusLabel(st),
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w800,
                          color: st == 'CHECKED_IN'
                              ? AppColors.green
                              : st == 'AUTO_LOGGED_OUT'
                                  ? AppColors.red
                                  : AppColors.muted,
                        ),
                      ),
                    ),
                  ),
                );
              })
            else
              ..._events.take(40).map((e) {
                final isBad = e.eventType == 'AUTO_LOGOUT' ||
                    e.eventType == 'REJECTED_OUTSIDE';
                return Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Card(
                    child: ListTile(
                      title: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(e.userName,
                              style: const TextStyle(
                                  fontSize: 13, fontWeight: FontWeight.w700)),
                          Text(fmt.format(e.createdAt),
                              style: const TextStyle(
                                  fontSize: 10,
                                  fontFamily: 'monospace',
                                  color: AppColors.muted)),
                        ],
                      ),
                      subtitle: Text(
                        '${e.eventType} · ${e.detail}',
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 11,
                          color: isBad ? AppColors.red : AppColors.muted,
                        ),
                      ),
                    ),
                  ),
                );
              }),
          ],
        ),
      ),
    );
  }
}
