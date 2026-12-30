import 'package:flutter/material.dart';
import '../config/app_theme.dart';
import '../config/departments.dart';

/// Elevated Editorial Stage card with warm hairline border and soft shadow.
class StageCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry? padding;
  final Color color;
  final Color borderColor;
  final double radius;
  final VoidCallback? onTap;

  const StageCard({
    super.key,
    required this.child,
    this.padding,
    this.color = AppColors.surface,
    this.borderColor = AppColors.border,
    this.radius = 22,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final inner = padding != null
        ? Padding(padding: padding!, child: child)
        : child;

    return Container(
      decoration: BoxDecoration(
        color: color,
        borderRadius: BorderRadius.circular(radius),
        border: Border.all(color: borderColor),
        boxShadow: [
          BoxShadow(
            color: AppColors.ink.withValues(alpha: 0.045),
            blurRadius: 16,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(radius),
        child: onTap != null
            ? Material(
                color: Colors.transparent,
                child: InkWell(onTap: onTap, child: inner),
              )
            : inner,
      ),
    );
  }
}

/// Deep Stage Ink hero container with subtle spotlight glow and brass hairline.
class StageHero extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final Color accentColor;
  final double radius;

  const StageHero({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(20),
    this.accentColor = AppColors.crimson,
    this.radius = 24,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(radius),
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            AppColors.ink,
            AppColors.inkSoft,
            Color.lerp(AppColors.ink, accentColor, 0.28)!,
          ],
        ),
        boxShadow: [
          BoxShadow(
            color: AppColors.ink.withValues(alpha: 0.18),
            blurRadius: 20,
            offset: const Offset(0, 8),
          ),
        ],
      ),
      child: Stack(
        children: [
          // Subtle stage spotlight orb
          Positioned(
            right: -28,
            top: -28,
            child: Container(
              height: 110,
              width: 110,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: AppColors.brass.withValues(alpha: 0.11),
              ),
            ),
          ),
          Padding(padding: padding, child: child),
        ],
      ),
    );
  }
}

/// Brass hairline divider with optional center diamond ornament.
class BrassRule extends StatelessWidget {
  final double width;
  const BrassRule({super.key, this.width = 64});

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: width / 2,
          height: 1.2,
          color: AppColors.brass.withValues(alpha: 0.65),
        ),
        Container(
          margin: const EdgeInsets.symmetric(horizontal: 6),
          height: 5,
          width: 5,
          decoration: const BoxDecoration(
            color: AppColors.brass,
            shape: BoxShape.circle,
          ),
        ),
        Container(
          width: width / 2,
          height: 1.2,
          color: AppColors.brass.withValues(alpha: 0.65),
        ),
      ],
    );
  }
}

/// Dashed perforated ticket divider for ID passes & QR cards.
class TicketDivider extends StatelessWidget {
  final Color bgColor;
  const TicketDivider({super.key, this.bgColor = AppColors.canvas});

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 24,
      child: Stack(
        alignment: Alignment.center,
        children: [
          LayoutBuilder(
            builder: (context, constraints) {
              const dashWidth = 6.0;
              const dashGap = 5.0;
              final count =
                  ((constraints.maxWidth - 28) / (dashWidth + dashGap)).floor();
              return Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: List.generate(
                  count > 0 ? count : 0,
                  (_) => Container(
                    width: dashWidth,
                    height: 1.4,
                    margin: const EdgeInsets.symmetric(horizontal: dashGap / 2),
                    color: AppColors.border,
                  ),
                ),
              );
            },
          ),
          Positioned(
            left: -10,
            child: Container(
              height: 20,
              width: 20,
              decoration: BoxDecoration(
                color: bgColor,
                shape: BoxShape.circle,
                border: Border.all(color: AppColors.border),
              ),
            ),
          ),
          Positioned(
            right: -10,
            child: Container(
              height: 20,
              width: 20,
              decoration: BoxDecoration(
                color: bgColor,
                shape: BoxShape.circle,
                border: Border.all(color: AppColors.border),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Consistent status chip across Member & Head views.
class StatusPill extends StatelessWidget {
  final String status;
  final bool darkSurface;

  const StatusPill({
    super.key,
    required this.status,
    this.darkSurface = false,
  });

  @override
  Widget build(BuildContext context) {
    final isIn = status == 'CHECKED_IN';
    final isAuto = status == 'AUTO_LOGGED_OUT';

    final Color bg;
    final Color fg;
    final Color dot;

    if (darkSurface) {
      if (isIn) {
        bg = AppColors.green.withValues(alpha: 0.28);
        fg = const Color(0xFF6EE7B7);
        dot = const Color(0xFF34D399);
      } else if (isAuto) {
        bg = AppColors.red.withValues(alpha: 0.28);
        fg = const Color(0xFFFCA5A5);
        dot = const Color(0xFFF87171);
      } else {
        bg = Colors.white.withValues(alpha: 0.14);
        fg = Colors.white70;
        dot = Colors.white54;
      }
    } else {
      if (isIn) {
        bg = AppColors.greenBg;
        fg = AppColors.green;
        dot = AppColors.green;
      } else if (isAuto) {
        bg = AppColors.redBg;
        fg = AppColors.red;
        dot = AppColors.red;
      } else {
        bg = AppColors.surfaceAlt;
        fg = AppColors.muted;
        dot = AppColors.hint;
      }
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            height: 6,
            width: 6,
            decoration: BoxDecoration(color: dot, shape: BoxShape.circle),
          ),
          const SizedBox(width: 5),
          Text(
            formatStatusLabel(status),
            style: TextStyle(
              color: fg,
              fontSize: 10.5,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }
}

/// Minimal empty list placeholder.
class StageEmpty extends StatelessWidget {
  final IconData icon;
  final String label;

  const StageEmpty({
    super.key,
    required this.icon,
    required this.label,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 28, horizontal: 16),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            height: 46,
            width: 46,
            decoration: const BoxDecoration(
              color: AppColors.surfaceAlt,
              shape: BoxShape.circle,
            ),
            child: Icon(icon, size: 22, color: AppColors.hint),
          ),
          const SizedBox(height: 10),
          Text(
            label,
            style: const TextStyle(
              fontSize: 12.5,
              fontWeight: FontWeight.w600,
              color: AppColors.muted,
            ),
          ),
        ],
      ),
    );
  }
}

/// Initials avatar with subtle brass ring.
class StageAvatar extends StatelessWidget {
  final String name;
  final double size;

  const StageAvatar({super.key, required this.name, this.size = 44});

  @override
  Widget build(BuildContext context) {
    final initials = name
        .split(' ')
        .where((p) => p.isNotEmpty)
        .map((p) => p[0])
        .take(2)
        .join()
        .toUpperCase();

    return Container(
      height: size,
      width: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: AppColors.ink,
        borderRadius: BorderRadius.circular(size * 0.34),
        border: Border.all(
          color: AppColors.brass.withValues(alpha: 0.7),
          width: 1.5,
        ),
      ),
      child: Text(
        initials.isEmpty ? 'U' : initials,
        style: TextStyle(
          color: AppColors.brassLight,
          fontSize: size * 0.34,
          fontWeight: FontWeight.w800,
        ),
      ),
    );
  }
}
