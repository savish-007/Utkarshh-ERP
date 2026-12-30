import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:qr_flutter/qr_flutter.dart';
import '../config/app_theme.dart';
import '../config/departments.dart';
import '../models/models.dart';
import '../services/api_service.dart';
import '../widgets/role_badge.dart';
import '../widgets/stage_widgets.dart';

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
      builder: (ctx) => Dialog(
        backgroundColor: Colors.transparent,
        child: StageCard(
          radius: 26,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: double.infinity,
                color: AppColors.ink,
                padding: const EdgeInsets.all(18),
                child: Column(
                  children: [
                    const Text(
                      'UTKARSHH ABHINAYA',
                      style: TextStyle(
                        fontSize: 9.5,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 1.8,
                        color: AppColors.brassLight,
                      ),
                    ),
                    const SizedBox(height: 5),
                    Text(
                      m.user.name,
                      style: const TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w800,
                        color: Colors.white,
                      ),
                    ),
                    const SizedBox(height: 6),
                    RoleBadge(department: m.user.department, compact: true),
                  ],
                ),
              ),
              Container(height: 3, color: AppColors.brass),
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 18, 20, 10),
                child: Column(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(color: AppColors.ink, width: 2),
                      ),
                      child: SizedBox(
                        width: 180,
                        height: 180,
                        child: QrImageView(
                            data: payload, backgroundColor: Colors.white),
                      ),
                    ),
                    const SizedBox(height: 10),
                    Text(
                      m.user.qrToken,
                      style: const TextStyle(
                          fontFamily: 'monospace',
                          fontSize: 11,
                          fontWeight: FontWeight.w700),
                    ),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
                child: Row(
                  children: [
                    Expanded(
                      child: TextButton(
                        onPressed: () async {
                          Navigator.pop(ctx);
                          final res =
                              await widget.api.regenerateQr(userId: m.user.id);
                          _msg(res.ok ? 'QR refreshed' : res.message);
                          await _load();
                        },
                        child: const Text('Refresh QR',
                            style: TextStyle(color: AppColors.red)),
                      ),
                    ),
                    Expanded(
                      child: FilledButton(
                        style: FilledButton.styleFrom(
                            backgroundColor: AppColors.ink),
                        onPressed: () => Navigator.pop(ctx),
                        child: const Text('Close'),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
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
          Padding(
            padding: const EdgeInsets.only(right: 10),
            child: TextButton.icon(
              style: TextButton.styleFrom(
                backgroundColor:
                    activeCount > 0 ? AppColors.amberBg : Colors.transparent,
                foregroundColor: AppColors.amberDark,
              ),
              onPressed: activeCount == 0 ? null : _bulkOut,
              icon: const Icon(Icons.logout_rounded, size: 15),
              label: Text('Out All ($activeCount)',
                  style: const TextStyle(fontSize: 12)),
            ),
          ),
        ],
      ),
      body: RefreshIndicator(
        color: AppColors.crimson,
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
          children: [
            TextField(
              decoration: InputDecoration(
                hintText: 'Search name or ID',
                prefixIcon: const Icon(Icons.search_rounded, size: 20),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(999),
                  borderSide: const BorderSide(color: AppColors.border),
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(999),
                  borderSide: const BorderSide(color: AppColors.border),
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(999),
                  borderSide:
                      const BorderSide(color: AppColors.ink, width: 1.5),
                ),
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
                    showCheckmark: false,
                    onSelected: (_) => setState(() => _roleFilter = 'ALL'),
                  ),
                  ...kDepartments.map(
                    (d) => Padding(
                      padding: const EdgeInsets.only(left: 6),
                      child: ChoiceChip(
                        label: Text(d.label),
                        selected: _roleFilter == d.key,
                        showCheckmark: false,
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
                  child: CircularProgressIndicator(color: AppColors.crimson),
                ),
              )
            else if (filtered.isEmpty)
              const StageCard(
                child: StageEmpty(
                  icon: Icons.people_outline_rounded,
                  label: 'No members',
                ),
              )
            else
              ...filtered.map((m) {
                final isIn = m.currentStatus == 'CHECKED_IN';
                return Padding(
                  padding: const EdgeInsets.only(bottom: 9),
                  child: StageCard(
                    radius: 18,
                    padding: const EdgeInsets.fromLTRB(12, 10, 8, 10),
                    child: Row(
                      children: [
                        StageAvatar(name: m.user.name, size: 42),
                        const SizedBox(width: 11),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                m.user.name,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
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
                                crossAxisAlignment: WrapCrossAlignment.center,
                                children: [
                                  RoleBadge(
                                      department: m.user.department,
                                      compact: true),
                                  StatusPill(status: m.currentStatus),
                                ],
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          onPressed: () => _showQr(m),
                          icon: Container(
                            padding: const EdgeInsets.all(6),
                            decoration: BoxDecoration(
                              color: AppColors.surfaceAlt,
                              borderRadius: BorderRadius.circular(10),
                              border: Border.all(color: AppColors.border),
                            ),
                            child: const Icon(Icons.qr_code_2_rounded,
                                size: 18, color: AppColors.ink),
                          ),
                        ),
                        if (isIn)
                          IconButton(
                            onPressed: () => _manualLogout(m),
                            icon: Container(
                              padding: const EdgeInsets.all(6),
                              decoration: BoxDecoration(
                                color: AppColors.crimsonBg,
                                borderRadius: BorderRadius.circular(10),
                              ),
                              child: const Icon(Icons.logout_rounded,
                                  size: 18, color: AppColors.crimson),
                            ),
                          ),
                      ],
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
