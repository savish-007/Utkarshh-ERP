import 'dart:async';
import 'package:geolocator/geolocator.dart';

class LocationFetchResult {
  final Position? position;
  final String? error;
  final bool openLocationSettings;
  final bool openAppSettings;

  LocationFetchResult({
    this.position,
    this.error,
    this.openLocationSettings = false,
    this.openAppSettings = false,
  });
}

/// Robust Android/iOS GPS helper with indoor auditorium fallback and clear prompts.
class LocationHelper {
  static Future<LocationFetchResult> getCurrentPosition() async {
    final serviceEnabled = await Geolocator.isLocationServiceEnabled();
    if (!serviceEnabled) {
      return LocationFetchResult(
        error: 'Turn on device Location (GPS)',
        openLocationSettings: true,
      );
    }

    var permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
    }

    if (permission == LocationPermission.denied) {
      return LocationFetchResult(error: 'Location permission denied');
    }

    if (permission == LocationPermission.deniedForever) {
      return LocationFetchResult(
        error: 'Allow Location in App Settings',
        openAppSettings: true,
      );
    }

    // 1) Try high-accuracy GPS (15s timeout)
    try {
      final pos = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          timeLimit: Duration(seconds: 15),
        ),
      );
      return LocationFetchResult(position: pos);
    } on TimeoutException {
      // Fall through to medium accuracy / indoor network location
    } catch (_) {
      // Fall through
    }

    // 2) Fallback: medium/network accuracy (great inside concrete auditoriums!)
    try {
      final pos = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.medium,
          timeLimit: Duration(seconds: 10),
        ),
      );
      return LocationFetchResult(position: pos);
    } catch (_) {
      // Fall through
    }

    // 3) Last resort: recent cached position on device
    final last = await Geolocator.getLastKnownPosition();
    if (last != null) {
      return LocationFetchResult(position: last);
    }

    return LocationFetchResult(
      error: 'Could not get GPS fix. Move near a window and retry.',
    );
  }
}
