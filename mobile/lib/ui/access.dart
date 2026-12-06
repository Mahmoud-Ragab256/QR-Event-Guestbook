import 'package:material_ui/material_ui.dart';

import '../data/notebook.dart';

class Access extends StatefulWidget {
  const Access({
    super.key,
    required this.repo,
    required this.onAccount,
    required this.onServer,
    this.claim = false,
  });
  final NotebookRepository repo;
  final ValueChanged<Json> onAccount;
  final VoidCallback onServer;
  final bool claim;
  @override
  State<Access> createState() => _AccessState();
}

class _AccessState extends State<Access> {
  final form = GlobalKey<FormState>();
  final email = TextEditingController(),
      pass = TextEditingController(),
      name = TextEditingController(),
      username = TextEditingController();
  bool register = false, busy = false;
  String? error;
  @override
  void dispose() {
    for (final c in [email, pass, name, username]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> submit() async {
    if (busy || !form.currentState!.validate()) return;
    setState(() {
      busy = true;
      error = null;
    });
    try {
      final result = await widget.repo.account(
        widget.claim
            ? 'username'
            : register
            ? 'register'
            : 'login',
        widget.claim
            ? {'username': username.text.trim()}
            : {
                'email': email.text.trim(),
                'password': pass.text,
                if (register) 'name': name.text.trim(),
                if (register) 'username': username.text.trim(),
              },
      );
      if (mounted) widget.onAccount(result);
    } catch (e) {
      if (mounted) setState(() => error = e.toString());
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Widget field(String label, TextEditingController c, {bool secret = false}) =>
      Padding(
        padding: const EdgeInsets.only(bottom: 14),
        child: TextFormField(
          controller: c,
          obscureText: secret,
          autocorrect: !secret,
          keyboardType: c == email
              ? TextInputType.emailAddress
              : TextInputType.text,
          decoration: InputDecoration(labelText: label),
          validator: (v) =>
              v == null || v.trim().isEmpty ? 'Enter your $label' : null,
        ),
      );
  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: const Text('GatherNote'),
      actions: [
        IconButton(
          tooltip: 'Server address',
          icon: const Icon(Icons.settings_outlined),
          onPressed: widget.onServer,
        ),
      ],
    ),
    body: SafeArea(
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 480),
          child: ListView(
            shrinkWrap: true,
            padding: const EdgeInsets.all(24),
            children: [
              const Align(
                alignment: Alignment.centerLeft,
                child: CircleAvatar(
                  radius: 30,
                  backgroundColor: Color(0xffede4ff),
                  child: Icon(Icons.auto_stories, size: 30),
                ),
              ),
              const SizedBox(height: 18),
              Text(
                widget.claim
                    ? 'Choose your username'
                    : register
                    ? 'Start your notebook'
                    : 'Welcome back',
                style: Theme.of(context).textTheme.headlineLarge,
              ),
              const SizedBox(height: 6),
              Text(
                widget.claim ? 'Friends can use this name to send you notes.' : 'Your photo memories and notes from friends, in one place.',
              ),
              const SizedBox(height: 24),
              if (!widget.claim)
                SegmentedButton<bool>(
                  segments: const [
                    ButtonSegment(value: false, label: Text('Sign in')),
                    ButtonSegment(value: true, label: Text('Sign up')),
                  ],
                  selected: {register},
                  onSelectionChanged: busy
                      ? null
                      : (v) => setState(() {
                          register = v.first;
                          error = null;
                        }),
                ),
              const SizedBox(height: 20),
              Form(
                key: form,
                child: Column(
                  children: [
                    if (register && !widget.claim) field('Your name', name),
                    if (register || widget.claim) field('Username', username),
                    if (!widget.claim) ...[
                      field('Email', email),
                      field('Password', pass, secret: true),
                    ],
                  ],
                ),
              ),
              if (error != null)
                Text(
                  error!,
                  style: TextStyle(color: Theme.of(context).colorScheme.error),
                ),
              FilledButton(
                onPressed: busy ? null : submit,
                child: Text(
                  busy
                      ? 'Please wait…'
                      : widget.claim
                      ? 'Save username'
                      : register
                      ? 'Create account'
                      : 'Sign in',
                ),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}
