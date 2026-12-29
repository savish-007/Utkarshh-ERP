import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:qr_flutter/qr_flutter.dart';
import '../config/app_theme.dart';
import '../config/departments.dart';
import '../models/models.dart';
import '../services/api_service.dart';
import '../widgets/role_badge.dart';

class HeadMembersScreen extends StatefulWidget {
  final ApiService api;
  const HeadMembersScreen({super.key, required this.api});

  @override
  State<HeadMembersScreen> createState() => _HeadMembersScreenState();
}

class _HeadMembersScreenState extends State<HeadMembersScreen> {
  List<MemberListItem> _members = [];
  String _roleFilter = 'ALL';
  String _query = '';
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final res = await widget.api.getMembers();
    if (!mounted) return;
    setState(() {
      _loading = false;
      if (res.ok) {
        _members = (res.data['members'] as List<dynamic>? ?? [])
            .map((e) => MemberListItem.fromJson(e as Map<String, dynamic>))
            .toList();
      }
    });
  }

  void _msg(String text) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(text)));
  }

  Future<void> _manualLogout(MemberListItem m) async {
    if (m.currentAttendanceId == null) return;
    final res = await widget.api.checkout(
      attendanceId: m.currentAttendanceId,
      notes: 'Manual Head checkout',
    );
    _msg(res.message);
    await _load();
  }

  Future<void> _bulkOut() async {
    final s = widget.api.activeSession;
    if (s == null) return;
    final res = await widget.api.checkout(bulkAll: true, sessionId: s.id);
    _msg(res.message);
    await _load();
  }

  void _showQr(MemberListItem m) {
    final payload = jsonEncode({
      'app': 'STAGETRACK_ERP',
      'v': 1,
      'token': m.user.qrToken,
      'sid': m.user.studentId,
    });
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(m.user.name, style: const TextStyle(fontSize: 16)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            RoleBadge(department: m.user.department),
            const SizedBox(height: 14),
            SizedBox(
              width: 200,
              height: 200,
              child: QrImageView(data: payload, backgroundColor: Colors.white),
            ),
            const SizedBox(height: 10),
            Text(m.user.qrToken,
                style: const TextStyle(fontFamily: 'monospace', fontSize: 11)),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () async {
              Navigator.pop(ctx);
              final res = await widget.api.regenerateQr(userId: m.user.id);
              _msg(res.ok ? 'QR refreshed' : res.message);
              await _load();
            },
            child: const Text('Refresh QR',
                style: TextStyle(color: AppColors.red)),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Close'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final activeCount =
        _members.where((m) => m.currentStatus == 'CHECKED_IN').length;
    final filtered = _members.where((m) {
      if (_roleFilter != 'ALL' && m.user.department != _roleFilter) {
        return false;
      }
      if (_query.isNotEmpty) {
        final q = _query.toLowerCase();
        return m.user.name.toLowerCase().contains(q) ||
            m.user.studentId.toLowerCase().contains(q);
      }
      return true;
    }).toList();

    return Scaffold(
      appBar: AppBar(
        title: const Text('Members'),
        actions: [
          TextButton.icon(
            onPressed: activeCount == 0 ? null : _bulkOut,
            icon: const Icon(Icons.logout_rounded, size: 16),
            label: Text('Out All ($activeCount)'),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.all(14),
          children: [
            TextField(
              decoration: const InputDecoration(
                hintText: 'Search name or ID',
                prefixIcon: Icon(Icons.search_rounded),
              ),
              onChanged: (v) => setState(() => _query = v),
            ),
            const SizedBox(height: 10),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  ChoiceChip(
                    label: const Text('All'),
                    selected: _roleFilter == 'ALL',
                    onSelected: (_) => setState(() => _roleFilter = 'ALL'),
                  ),
                  ...kDepartments.map(
                    (d) => Padding(
                      padding: const EdgeInsets.only(left: 6),
                      child: ChoiceChip(
                        label: Text(d.label),
                        selected: _roleFilter == d.key,
                        onSelected: (_) => setState(() => _roleFilter = d.key),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            if (_loading)
              const Center(
                child: Padding(
                  padding: EdgeInsets.all(24),
                  child: CircularProgressIndicator(),
                ),
              )
            else
              ...filtered.map((m) {
                final isIn = m.currentStatus == 'CHECKED_IN';
                return Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Card(
                    child: Padding(
                      padding: const EdgeInsets.all(12),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  m.user.name,
                                  style: const TextStyle(
                                    fontSize: 13.5,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Wrap(
                                  spacing: 6,
                                  crossAxisAlignment: WrapCrossAlignment.center,
                                  children: [
                                    RoleBadge(
                                        department: m.user.department,
                                        compact: true),
                                    Text(
                                      formatStatusLabel(m.currentStatus),
                                      style: TextStyle(
                                        fontSize: 11,
                                        fontWeight: FontWeight.w700,
                                        color: isIn
                                            ? AppColors.green
                                            : m.currentStatus ==
                                                    'AUTO_LOGGED_OUT'
                                                ? AppColors.red
                                                : AppColors.muted,
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                          IconButton(
                            onPressed: () => _showQr(m),
                            icon: const Icon(Icons.qr_code_2_rounded,
                                color: AppColors.ink),
                          ),
                          if (isIn)
                            IconButton(
                              onPressed: () => _manualLogout(m),
                              icon: const Icon(Icons.logout_rounded,
                                  color: AppColors.crimson),
                            ),
                        ],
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
