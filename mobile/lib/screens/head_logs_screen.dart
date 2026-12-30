import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../config/app_theme.dart';
import '../config/departments.dart';
import '../models/models.dart';
import '../services/api_service.dart';
import '../widgets/role_badge.dart';
import '../widgets/stage_widgets.dart';

class HeadLogsScreen extends StatefulWidget {
  final ApiService api;
  const HeadLogsScreen({super.key, required this.api});

  @override
  State<HeadLogsScreen> createState() => _HeadLogsScreenState();
}

class _HeadLogsScreenState extends State<HeadLogsScreen> {
  String _tab = 'LEDGER';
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
        color: AppColors.crimson,
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
          children: [
            // Clean Segmented Switch
            Container(
              padding: const EdgeInsets.all(4),
              decoration: BoxDecoration(
                color: AppColors.surface,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: AppColors.border),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: _SegTab(
                      label: 'Attendance (${_records.length})',
                      active: _tab == 'LEDGER',
                      onTap: () => setState(() => _tab = 'LEDGER'),
                    ),
                  ),
                  Expanded(
                    child: _SegTab(
                      label: 'Audit (${_events.length})',
                      active: _tab == 'AUDIT',
                      onTap: () => setState(() => _tab = 'AUDIT'),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
            if (_loading)
              const Center(
                child: Padding(
                  padding: EdgeInsets.all(24),
                  child: CircularProgressIndicator(color: AppColors.crimson),
                ),
              )
            else if (_tab == 'LEDGER')
              _records.isEmpty
                  ? const StageCard(
                      child: StageEmpty(
                        icon: Icons.receipt_long_outlined,
                        label: 'No records',
                      ),
                    )
                  : Column(
                      children: _records.take(40).map((raw) {
                        final r = raw as Map<String, dynamic>;
                        final u = r['user'] as Map<String, dynamic>? ?? {};
                        final s = r['session'] as Map<String, dynamic>? ?? {};
                        final st = r['status']?.toString() ?? '';
                        final barColor = st == 'CHECKED_IN'
                            ? AppColors.green
                            : st == 'AUTO_LOGGED_OUT'
                                ? AppColors.red
                                : AppColors.hint;
                        return Padding(
                          padding: const EdgeInsets.only(bottom: 9),
                          child: StageCard(
                            radius: 18,
                            child: IntrinsicHeight(
                              child: Row(
                                children: [
                                  Container(width: 4, color: barColor),
                                  Expanded(
                                    child: Padding(
                                      padding: const EdgeInsets.fromLTRB(
                                          12, 11, 12, 11),
                                      child: Row(
                                        children: [
                                          Expanded(
                                            child: Column(
                                              crossAxisAlignment:
                                                  CrossAxisAlignment.start,
                                              children: [
                                                Text(
                                                  u['name']?.toString() ??
                                                      'Member',
                                                  style: const TextStyle(
                                                    fontSize: 13.5,
                                                    fontWeight: FontWeight.w800,
                                                    color: AppColors.ink,
                                                  ),
                                                ),
                                                const SizedBox(height: 4),
                                                Wrap(
                                                  spacing: 6,
                                                  runSpacing: 4,
                                                  crossAxisAlignment:
                                                      WrapCrossAlignment.center,
                                                  children: [
                                                    RoleBadge(
                                                      department:
                                                          r['department']
                                                                  ?.toString() ??
                                                              'SET',
                                                      compact: true,
                                                    ),
                                                    Text(
                                                      '${s['date'] ?? ''} · ${formatDuration((r['durationMins'] as num?)?.toInt())}',
                                                      style: const TextStyle(
                                                        fontSize: 11,
                                                        color: AppColors.muted,
                                                      ),
                                                    ),
                                                  ],
                                                ),
                                              ],
                                            ),
                                          ),
                                          StatusPill(status: st),
                                        ],
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        );
                      }).toList(),
                    )
            else if (_events.isEmpty)
              const StageCard(
                child: StageEmpty(
                  icon: Icons.history_rounded,
                  label: 'No events',
                ),
              )
            else
              Column(
                children: _events.take(40).map((e) {
                  final isBad = e.eventType == 'AUTO_LOGOUT' ||
                      e.eventType == 'REJECTED_OUTSIDE';
                  final isOk = e.eventType == 'CHECK_IN';
                  final barColor = isBad
                      ? AppColors.red
                      : isOk
                          ? AppColors.green
                          : AppColors.hint;
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 9),
                    child: StageCard(
                      radius: 18,
                      child: IntrinsicHeight(
                        child: Row(
                          children: [
                            Container(width: 4, color: barColor),
                            Expanded(
                              child: Padding(
                                padding:
                                    const EdgeInsets.fromLTRB(12, 10, 12, 10),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      mainAxisAlignment:
                                          MainAxisAlignment.spaceBetween,
                                      children: [
                                        Text(
                                          e.userName,
                                          style: const TextStyle(
                                            fontSize: 13,
                                            fontWeight: FontWeight.w800,
                                            color: AppColors.ink,
                                          ),
                                        ),
                                        Text(
                                          fmt.format(e.createdAt),
                                          style: const TextStyle(
                                            fontSize: 10,
                                            fontFamily: 'monospace',
                                            color: AppColors.hint,
                                          ),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 3),
                                    Text(
                                      '${e.eventType} · ${e.detail}',
                                      maxLines: 2,
                                      overflow: TextOverflow.ellipsis,
                                      style: TextStyle(
                                        fontSize: 11,
                                        color: isBad
                                            ? AppColors.red
                                            : AppColors.muted,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  );
                }).toList(),
              ),
          ],
        ),
      ),
    );
  }
}

class _SegTab extends StatelessWidget {
  final String label;
  final bool active;
  final VoidCallback onTap;

  const _SegTab({
    required this.label,
    required this.active,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 160),
        padding: const EdgeInsets.symmetric(vertical: 10),
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: active ? AppColors.ink : Colors.transparent,
          borderRadius: BorderRadius.circular(12),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w700,
            color: active ? Colors.white : AppColors.muted,
          ),
        ),
      ),
    );
  }
}
