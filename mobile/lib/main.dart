import 'package:material_ui/material_ui.dart';

import 'data/notebook.dart';
import 'ui/access.dart';
import 'ui/home.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const GatherNote());
}

class GatherNote extends StatelessWidget {
  const GatherNote({super.key});
  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'GatherNote',
    debugShowCheckedModeBanner: false,
    theme: ThemeData(
      useMaterial3: true,
      colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xff6d28d9)),
      scaffoldBackgroundColor: const Color(0xfffff8f0),
      appBarTheme: const AppBarTheme(backgroundColor: Color(0xfffff8f0)),
      inputDecorationTheme: const InputDecorationTheme(
        filled: true,
        fillColor: Colors.white,
        border: OutlineInputBorder(),
      ),
    ),
    home: const SessionGate(),
  );
}

class SessionGate extends StatefulWidget {
  const SessionGate({super.key});
  @override
  State<SessionGate> createState() => _SessionGateState();
}

class _SessionGateState extends State<SessionGate> {
  NotebookRepository? repo;
  Json? user;
  bool loading = true;
  String? error;
  @override
  void initState() {
    super.initState();
    restore();
  }

  Future<void> restore() async {
    setState(() {
      loading = true;
      error = null;
    });
    try {
      final address = await secureStore.read(key: 'server') ?? defaultOrigin();
      final origin = validateOrigin(address);
      final key = 'session:${origin.origin}';
      repo?.api.dispose();
      final api = NotebookApi(
        origin: origin,
        persist: (v) => v == null
            ? secureStore.delete(key: key)
            : secureStore.write(key: key, value: v),
      );
      repo = NotebookRepository(api);
      api.session = await secureStore.read(key: key);
      user = null;
      if (api.session != null) {
        try {
          user = await repo!.account('me');
        } on Problem catch (e) {
          if (e.status != 401) rethrow;
          await api.forget();
        }
      }
    } catch (e) {
      error = e.toString();
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> server() async {
    final value = await ask(
      context,
      'GatherNote server',
      'Website address',
      initial: repo?.api.origin.toString() ?? defaultOrigin(),
    );
    if (value == null) return;
    try {
      final origin = validateOrigin(value);
      await secureStore.write(key: 'server', value: origin.toString());
      await restore();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.toString())));
      }
    }
  }

  Future<void> logout() async {
    await repo!.api.call('auth/logout', method: 'POST');
    await repo!.api.forget();
    PaintingBinding.instance.imageCache.clear();
    PaintingBinding.instance.imageCache.clearLiveImages();
    if (mounted) setState(() => user = null);
  }

  @override
  void dispose() {
    repo?.api.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (loading) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    if (error != null) {
      return Scaffold(
        body: SafeArea(
          child: Center(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(error!),
                TextButton(onPressed: restore, child: const Text('Retry')),
                TextButton(
                  onPressed: server,
                  child: const Text('Change server'),
                ),
              ],
            ),
          ),
        ),
      );
    }
    if (user?['username'] == null) {
      return Access(
        key: ValueKey(user?['id']),
        repo: repo!,
        claim: user != null,
        onAccount: (u) => setState(() => user = u),
        onServer: server,
      );
    }
    return Home(repo: repo!, user: user!, signOut: logout);
  }
}
