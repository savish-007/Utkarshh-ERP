import 'package:flutter/material.dart';
import '../config/departments.dart';

class RoleBadge extends StatelessWidget {
  final String department;
  final bool showIcon;
  final bool compact;

  const RoleBadge({
    super.key,
    required this.department,
    this.showIcon = true,
    this.compact = false,
  });

  @override
  Widget build(BuildContext context) {
    final meta = getDepartmentMeta(department);
    return Container(
      padding: EdgeInsets.symmetric(
        horizontal: compact ? 8 : 10,
        vertical: compact ? 3 : 5,
      ),
      decoration: BoxDecoration(
        color: meta.bg,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: meta.border),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (showIcon) ...[
            Icon(meta.icon, size: compact ? 12 : 14, color: meta.color),
            const SizedBox(width: 4),
          ],
          Text(
            meta.label,
            style: TextStyle(
              color: meta.color,
              fontSize: compact ? 10.5 : 12,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }
}
