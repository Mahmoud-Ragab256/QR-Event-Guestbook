import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:url_launcher/url_launcher.dart';

import '../data/notebook.dart';
import 'compose.dart';

Future<String?> ask(
  BuildContext context,
  String title,
  String label, {
  String initial = '',
}) async {
  String value = initial;
  return showDialog<String>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: Text(title),
      content: TextFormField(
        initialValue: initial,
        autofocus: true,
        decoration: InputDecoration(labelText: label),
        onChanged: (v) => value = v,
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(ctx),
          child: const Text('Cancel'),
        ),
        FilledButton(
          onPressed: () => Navigator.pop(ctx, value.trim()),
          child: const Text('Continue'),
        ),
      ],
    ),
  );
}

class Home extends StatefulWidget {
  const Home({
    super.key,
    required this.repo,
    required this.user,
    required this.signOut,
  });
  final NotebookRepository repo;
  final Json user;
  final Future<void> Function() signOut;
  @override
  State<Home> createState() => _HomeState();
}

class _HomeState extends State<Home> {
  late final model = NotebookModel(widget.repo);
  bool working = false;
  @override
  void initState() {
    super.initState();
    model.load();
  }

  @override
  void dispose() {
    model.dispose();
    super.dispose();
  }

  Future<void> run(Future<void> Function() action) async {
    if (working) return;
    setState(() => working = true);
    try {
      await action();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.toString())));
      }
    } finally {
      if (mounted) setState(() => working = false);
    }
  }

  Future<void> compose(bool letter) async {
    final ok = await Navigator.push<bool>(
      context,
      MaterialPageRoute(
        builder: (_) => Compose(repo: widget.repo, letter: letter),
      ),
    );
    if (ok == true && mounted) {
      await model.load(select: letter ? 'sent' : 'mine');
    }
  }

  Future<void> openInvite() async {
    final value = await ask(
      context,
      'Open invitation',
      'Paste your GatherNote invitation link',
    );
    if (value == null) return;
    final uri = Uri.tryParse(value);
    if (uri == null ||
        uri.originOrNull != widget.repo.api.origin.origin ||
        uri.pathSegments.length != 2 ||
        uri.pathSegments.first != 'invite') {
      throw const Problem('Paste an invitation from this GatherNote server.');
    }
    await widget.repo.openInvite(uri.pathSegments.last);
    await model.load(select: 'invitations');
  }

  Future<void> share(Entry entry) async {
    final mode = await showModalBottomSheet<String>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const Icon(Icons.alternate_email),
              title: const Text('Invite by username'),
              onTap: () => Navigator.pop(ctx, 'name'),
            ),
            ListTile(
              leading: const Icon(Icons.qr_code),
              title: const Text('Show group QR'),
              onTap: () => Navigator.pop(ctx, 'qr'),
            ),
          ],
        ),
      ),
    );
    if (!mounted || mode == null) return;
    if (mode == 'name') {
      final name = await ask(
        context,
        'Share this memory',
        'Recipient username',
      );
      if (name == null) return;
      await widget.repo.invite(entry.id, name.replaceFirst(RegExp(r'^@'), ''));
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(const SnackBar(content: Text('Invitation sent')));
      }
      return;
    }
    final uri = await widget.repo.qr(entry.id);
    if (!mounted) return;
    await showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Join this memory'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ColoredBox(
              color: Colors.white,
              child: QrImageView(data: uri.toString(), size: 200),
            ),
            const SizedBox(height: 12),
            const Text('Each friend decides whether to keep this memory.'),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () =>
                Clipboard.setData(ClipboardData(text: uri.toString())),
            child: const Text('Copy link'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Done'),
          ),
        ],
      ),
    );
  }

  Widget photo(Entry e, int i, {BoxFit fit = BoxFit.contain}) => Image.network(
    widget.repo.api.url('/api/memories/${e.memoryId}/photos/$i').toString(),
    headers: {'Cookie': widget.repo.api.session ?? ''},
    fit: fit,
    errorBuilder: (_, _, _) =>
        const Center(child: Icon(Icons.broken_image_outlined)),
  );
  void gallery(Entry e) {
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (ctx) => Scaffold(
          appBar: AppBar(title: Text('Photos · ${e.photos}')),
          body: PageView.builder(
            itemCount: e.photos,
            itemBuilder: (_, i) => Column(
              children: [
                Expanded(
                  child: InteractiveViewer(child: Center(child: photo(e, i))),
                ),
                SafeArea(child: Text('${i + 1} / ${e.photos}')),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget card(Entry e, int i) {
    final date = e.date?.toLocal(), folder = model.folder;
    return Card(
      color: const [
        Color(0xffffefbd),
        Color(0xffede4ff),
        Color(0xffdef3e6),
        Color(0xffffe3d8),
      ][i % 4],
      margin: const EdgeInsets.only(bottom: 14),
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Text(e.emoji, style: const TextStyle(fontSize: 26)),
                const Spacer(),
                if (date != null)
                  Text(
                    MaterialLocalizations.of(context).formatMediumDate(date),
                  ),
              ],
            ),
            if (folder != 'mine')
              Text(
                folder == 'sent' ? 'To @${e.recipient}' : 'From @${e.sender}',
                style: const TextStyle(fontWeight: FontWeight.bold),
              ),
            const SizedBox(height: 8),
            Text(
              folder == 'invitations'
                  ? (e.kind == 'note'
                        ? 'A personal note for you'
                        : 'A shared memory invitation')
                  : e.text,
              style: const TextStyle(fontSize: 18),
            ),
            if (folder != 'invitations' && e.photos > 0) ...[
              const SizedBox(height: 12),
              SizedBox(
                height: 154,
                child: Stack(
                  children: [
                    for (int j = (e.photos > 3 ? 3 : e.photos) - 1; j >= 0; j--)
                      Positioned(
                        left: j * 9.0,
                        top: j * 4.0,
                        right: 22 - j * 9.0,
                        bottom: 12 - j * 4.0,
                        child: DecoratedBox(
                          decoration: BoxDecoration(
                            color: Colors.white,
                            boxShadow: const [
                              BoxShadow(color: Colors.black26, blurRadius: 3),
                            ],
                          ),
                          child: Padding(
                            padding: const EdgeInsets.all(5),
                            child: photo(e, j),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
              TextButton(
                onPressed: () => gallery(e),
                child: Text('View all ${e.photos} photos'),
              ),
            ],
            if (folder == 'mine')
              TextButton.icon(
                onPressed: working ? null : () => run(() => share(e)),
                icon: const Icon(Icons.ios_share),
                label: const Text('Share memory'),
              ),
            if (folder == 'sent') Text(e.status),
            if (folder == 'invitations')
              Wrap(
                spacing: 8,
                children: [
                  for (final accept in [true, false])
                    OutlinedButton(
                      onPressed: working
                          ? null
                          : () => run(() async {
                              await widget.repo.decide(e.id, accept);
                              await model.load();
                            }),
                      child: Text(accept ? 'Accept' : 'Decline'),
                    ),
                ],
              ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: const Text('GatherNote'),
      actions: [
        PopupMenuButton<String>(
          onSelected: (v) => run(() async {
            if (v == 'logout') {
              await widget.signOut();
            } else if (v == 'invite') {
              await openInvite();
            } else {
              await launchUrl(
                widget.repo.api.url('/dashboard'),
                mode: LaunchMode.externalApplication,
              );
            }
          }),
          itemBuilder: (_) => const [
            PopupMenuItem(value: 'invite', child: Text('Open invitation link')),
            PopupMenuItem(
              value: 'events',
              child: Text('Event guestbooks on web'),
            ),
            PopupMenuItem(value: 'logout', child: Text('Sign out')),
          ],
        ),
      ],
    ),
    body: SafeArea(
      child: ListenableBuilder(
        listenable: model,
        builder: (_, _) => RefreshIndicator(
          onRefresh: model.load,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 36),
            physics: const AlwaysScrollableScrollPhysics(),
            children: [
              Text('@${widget.user["username"]}'),
              Text(
                'My notebook',
                style: Theme.of(context).textTheme.headlineLarge,
              ),
              const SizedBox(height: 16),
              Wrap(
                spacing: 10,
                runSpacing: 8,
                children: [
                  FilledButton.icon(
                    onPressed: () => compose(false),
                    icon: const Icon(Icons.add),
                    label: const Text('New memory'),
                  ),
                  OutlinedButton.icon(
                    onPressed: () => compose(true),
                    icon: const Icon(Icons.mail_outline),
                    label: const Text('Write a note'),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    for (final f in folders.entries)
                      Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: ChoiceChip(
                          label: Text(f.value),
                          selected: model.folder == f.key,
                          onSelected: (_) => model.load(select: f.key),
                        ),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 18),
              if (model.loading) const LinearProgressIndicator(),
              if (model.error != null) ...[
                Text(model.error!),
                TextButton(onPressed: model.load, child: const Text('Retry')),
              ],
              if (!model.loading &&
                  model.error == null &&
                  model.entries.isEmpty)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 40),
                  child: Text(
                    {
                      'mine': 'Your first memory starts here.',
                      'shared': 'Memories you accept appear here.',
                      'invitations': 'Incoming invitations will appear here.',
                      'received': 'Notes from friends appear here after you accept them.',
                      'sent': 'Notes and invitations you send appear here.',
                    }[model.folder]!,
                    textAlign: TextAlign.center,
                  ),
                ),
              for (var i = 0; i < model.entries.length; i++)
                card(model.entries[i], i),
              if (model.cursor != null)
                TextButton(
                  onPressed: model.loading
                      ? null
                      : () => model.load(more: true),
                  child: const Text('Load more'),
                ),
            ],
          ),
        ),
      ),
    ),
  );
}

extension on Uri {
  String? get originOrNull =>
      hasAuthority && ['http', 'https'].contains(scheme) ? origin : null;
}
