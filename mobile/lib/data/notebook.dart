import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

typedef Json = Map<String, dynamic>;

class Problem implements Exception {
  final String message;
  final int status;
  const Problem(this.message, [this.status = 0]);
  @override
  String toString() => message;
}

class NotebookApi {
  NotebookApi({required this.origin, this.persist});
  final Uri origin;
  final Future<void> Function(String?)? persist;
  final _http = HttpClient()..connectionTimeout = const Duration(seconds: 12);
  String? session;
  Uri url(String path) => origin.resolve(path);
  Future<dynamic> call(String path, {String method = 'GET', Json? body}) async {
    try {
      final request = await _http.openUrl(method, url('/api/$path'));
      request.followRedirects = false;
      request.headers.set('X-GatherNote', '1');
      if (session != null) request.headers.set('Cookie', session!);
      if (body != null) {
        request.headers.contentType = ContentType.json;
        request.add(utf8.encode(jsonEncode(body)));
      }
      final response = await request.close().timeout(
        const Duration(seconds: 25),
      );
      final raw = await utf8.decoder
          .bind(response)
          .join()
          .timeout(const Duration(seconds: 25));
      final data = raw.isEmpty ? null : jsonDecode(raw);
      if (response.statusCode >= 300) {
        throw Problem(
          data is Map
              ? (data['message'] ?? 'Request failed').toString()
              : 'Request failed',
          response.statusCode,
        );
      }
      for (final c in response.cookies) {
        if (c.name == 'gn.sid') {
          session = '${c.name}=${c.value}';
          await persist?.call(session);
        }
      }
      return data;
    } on SocketException {
      throw const Problem(
        'Cannot reach GatherNote. Check the server address and your connection.',
      );
    } on TimeoutException {
      throw const Problem('The server took too long to respond. Try again.');
    } on FormatException {
      throw const Problem(
        'This address did not return a GatherNote API response.',
      );
    }
  }

  Future<void> forget() async {
    session = null;
    await persist?.call(null);
  }

  void dispose() => _http.close(force: true);
}

class Entry {
  final String id, text, emoji, sender, recipient, kind, status, memoryId;
  final DateTime? date;
  final int photos;
  Entry.from(Json v)
    : id = v['_id'],
      text = v['body'] ?? '',
      emoji = v['emoji'] ?? '💌',
      sender = v['sender'] ?? '',
      recipient = v['recipient'] ?? '',
      kind = v['kind'] ?? '',
      status = v['status'] ?? '',
      memoryId = v['memory'] ?? v['_id'],
      date = DateTime.tryParse(v['memoryDate'] ?? v['createdAt'] ?? ''),
      photos = v['photoCount'] ?? 0;
}

const folders = {
  'mine': 'My memories',
  'shared': 'Shared',
  'invitations': 'Invitations',
  'received': 'Notes to me',
  'sent': 'Sent',
};

class NotebookRepository {
  NotebookRepository(this.api);
  final NotebookApi api;
  Future<(List<Entry>, String?)> entries(String folder, String? cursor) async {
    final data = await api.call(
      'memories?folder=$folder&cursor=${cursor ?? ""}',
    );
    return (
      (data['items'] as List).map((v) => Entry.from(v)).toList(),
      data['next'] as String?,
    );
  }

  Future<Json> account(String route, [Json? values]) async => await api.call(
    'auth/$route',
    method: values == null
        ? 'GET'
        : route == 'username'
        ? 'PATCH'
        : 'POST',
    body: values,
  ) as Json;
  Future<void> send({
    required String text,
    required String emoji,
    required String id,
    String? recipient,
    List<String> photos = const [],
  }) async {
    await api.call(
      recipient == null ? 'memories' : 'notes',
      method: 'POST',
      body: {
        'body': text,
        'emoji': emoji,
        'submissionId': id,
        'username': ?recipient,
        if (recipient == null) 'photos': photos,
      },
    );
  }

  Future<void> invite(String id, String username) async {
    await api.call(
      'memories/$id/share',
      method: 'POST',
      body: {'username': username},
    );
  }

  Future<Uri> qr(String id) async =>
      api.url((await api.call('memories/$id/qr', method: 'POST'))['path']);
  Future<void> decide(String id, bool accept) async {
    await api.call(
      'invitations/$id',
      method: 'PATCH',
      body: {'status': accept ? 'accepted' : 'declined'},
    );
  }

  Future<void> openInvite(String token) async {
    await api.call('invitations/$token/open', method: 'POST');
  }
}

class NotebookModel extends ChangeNotifier {
  NotebookModel(this.repo);
  final NotebookRepository repo;
  String folder = 'mine';
  List<Entry> entries = [];
  String? cursor, error;
  bool loading = false;
  int _version = 0;
  Future<void> load({String? select, bool more = false}) async {
    if (more && (loading || cursor == null)) return;
    final version = ++_version;
    folder = select ?? folder;
    if (!more) {
      entries = [];
      cursor = null;
    }
    loading = true;
    error = null;
    notifyListeners();
    try {
      final page = await repo.entries(folder, more ? cursor : null);
      if (version != _version) return;
      entries = [...entries, ...page.$1];
      cursor = page.$2;
    } catch (e) {
      if (version == _version) error = e.toString();
    } finally {
      if (version == _version) {
        loading = false;
        notifyListeners();
      }
    }
  }

  @override
  void dispose() {
    _version++;
    super.dispose();
  }
}

const secureStore = FlutterSecureStorage();
String defaultOrigin() {
  const configured = String.fromEnvironment('GATHERNOTE_URL');
  return configured.isNotEmpty
      ? configured
      : Platform.isAndroid
      ? 'http://10.0.2.2:3000'
      : 'http://localhost:3000';
}

Uri validateOrigin(String text) {
  final uri = Uri.tryParse(text.trim());
  if (uri == null ||
      !uri.hasAuthority ||
      uri.host.isEmpty ||
      uri.userInfo.isNotEmpty ||
      uri.hasQuery ||
      uri.hasFragment ||
      !['', '/'].contains(uri.path) ||
      !(uri.scheme == 'https' || (kDebugMode && uri.scheme == 'http'))) {
    throw const Problem(
      'Enter a valid GatherNote HTTPS origin (local HTTP is supported in debug builds).',
    );
  }
  return uri.replace(path: '');
}
