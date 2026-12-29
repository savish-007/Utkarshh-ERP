import 'package:flutter/material.dart';

class DepartmentMeta {
  final String key;
  final String label;
  final IconData icon;
  final Color color;
  final Color bg;
  final Color border;

  const DepartmentMeta({
    required this.key,
    required this.label,
    required this.icon,
    required this.color,
    required this.bg,
    required this.border,
  });
}

/// All 6 Theater Club roles — edit labels, icons, or colors here.
const List<DepartmentMeta> kDepartments = [
  DepartmentMeta(
    key: 'SET',
    label: 'Set',
    icon: Icons.construction_rounded,
    color: Color(0xFF4338CA),
    bg: Color(0xFFEEF2FF),
    border: Color(0xFFC7D2FE),
  ),
  DepartmentMeta(
    key: 'PROPERTY',
    label: 'Property',
    icon: Icons.inventory_2_rounded,
    color: Color(0xFFB45309),
    bg: Color(0xFFFEF3C7),
    border: Color(0xFFFDE68A),
  ),
  DepartmentMeta(
    key: 'COSTUME',
    label: 'Costume',
    icon: Icons.checkroom_rounded,
    color: Color(0xFFA21CAF),
    bg: Color(0xFFFAE8FF),
    border: Color(0xFFF5D0FE),
  ),
  DepartmentMeta(
    key: 'MAKEUP',
    label: 'Makeup',
    icon: Icons.auto_awesome_rounded,
    color: Color(0xFFBE123C),
    bg: Color(0xFFFFE4E6),
    border: Color(0xFFFECDD3),
  ),
  DepartmentMeta(
    key: 'INSTRUMENTS',
    label: 'Instruments',
    icon: Icons.music_note_rounded,
    color: Color(0xFF0F766E),
    bg: Color(0xFFCCFBF1),
    border: Color(0xFF99F6E4),
  ),
  DepartmentMeta(
    key: 'SOCIAL_MEDIA',
    label: 'Social Media',
    icon: Icons.camera_alt_rounded,
    color: Color(0xFF0369A1),
    bg: Color(0xFFE0F2FE),
    border: Color(0xFFBAE6FD),
  ),
];

const List<String> kYearOptions = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  'Postgraduate',
];

DepartmentMeta getDepartmentMeta(String key) {
  for (final d in kDepartments) {
    if (d.key == key) return d;
  }
  return const DepartmentMeta(
    key: 'ALL',
    label: 'All',
    icon: Icons.verified_user_rounded,
    color: Color(0xFFFFFFFF),
    bg: Color(0xFF16161B),
    border: Color(0xFF16161B),
  );
}

String formatDuration(int? mins) {
  if (mins == null) return 'Live';
  if (mins < 60) return '${mins}m';
  final h = mins ~/ 60;
  final m = mins % 60;
  return m == 0 ? '${h}h' : '${h}h ${m}m';
}

String formatStatusLabel(String status) {
  switch (status) {
    case 'CHECKED_IN':
      return 'Present';
    case 'AUTO_LOGGED_OUT':
      return 'Auto-Exit';
    case 'CHECKED_OUT':
      return 'Logged Out';
    default:
      return 'Absent';
  }
}
