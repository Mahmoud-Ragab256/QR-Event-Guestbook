import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';
import 'package:image_picker/image_picker.dart';
import 'package:image/image.dart' as img;
import 'package:uuid/uuid.dart';

import '../data/notebook.dart';

Uint8List encodePhoto(Uint8List bytes) {
  final image = img.decodeImage(bytes);
  if (image == null) throw const Problem('Choose a JPEG or PNG photo.');
  final rotated = img.bakeOrientation(image);
  final sized = rotated.width > 1000 || rotated.height > 1000
      ? img.copyResize(
          rotated,
          width: rotated.width >= rotated.height ? 1000 : null,
          height: rotated.height > rotated.width ? 1000 : null,
        )
      : rotated;
  final result = img.encodeJpg(sized, quality: 70);
  if (result.length > 385000) throw const Problem('Choose a smaller photo.');
  return result;
}

class Compose extends StatefulWidget {
  const Compose({super.key, required this.repo, required this.letter});
  final NotebookRepository repo;
  final bool letter;
  @override
  State<Compose> createState() => _ComposeState();
}

class _ComposeState extends State<Compose> {
  final text = TextEditingController(), recipient = TextEditingController();
  final photos = <Uint8List>[];
  final id = const Uuid().v4();
  String emoji = '💜';
  String? error;
  bool busy = false;
  @override
  void dispose() {
    text.dispose();
    recipient.dispose();
    super.dispose();
  }

  Future<void> perform(Future<void> Function() run) async {
    if (busy) return;
    setState(() {
      busy = true;
      error = null;
    });
    try {
      await run();
    } catch (e) {
      if (mounted) setState(() => error = e.toString());
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> pick() => perform(() async {
    final files = await ImagePicker().pickMultiImage(
      maxWidth: 1200,
      maxHeight: 1200,
      imageQuality: 80,
      requestFullMetadata: false,
    );
    if (files.length + photos.length > 10) {
      throw const Problem('Choose up to ten photos.');
    }
    final batch = <Uint8List>[];
    for (final f in files) {
      if (await f.length() > 16000000) {
        throw const Problem('Choose a smaller photo.');
      }
      batch.add(await compute(encodePhoto, await f.readAsBytes()));
    }
    if (mounted) setState(() => photos.addAll(batch));
  });
  Future<void> save() => perform(() async {
    final who = recipient.text.trim().replaceFirst(RegExp(r'^@'), '');
    if (text.text.trim().isEmpty || (widget.letter && who.isEmpty)) {
      throw const Problem('Fill in the note and any recipient.');
    }
    await widget.repo.send(
      text: text.text.trim(),
      emoji: emoji,
      id: id,
      recipient: widget.letter ? who : null,
      photos: photos.map(base64Encode).toList(),
    );
    if (mounted) Navigator.pop(context, true);
  });
  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(widget.letter ? 'A personal note' : 'New memory'),
    ),
    body: SafeArea(
      child: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          if (widget.letter) ...[
            TextField(
              controller: recipient,
              decoration: const InputDecoration(
                labelText: 'Recipient username',
                prefixText: '@',
              ),
            ),
            const SizedBox(height: 16),
          ],
          TextField(
            controller: text,
            minLines: 5,
            maxLines: 9,
            maxLength: 500,
            decoration: InputDecoration(
              labelText: widget.letter
                  ? 'Your note'
                  : 'What do you want to remember?',
            ),
          ),
          Wrap(
            spacing: 5,
            children:
                [
                      '💜',
                      '✨',
                      '🎉',
                      '🥹',
                      '🌻',
                      '🫶',
                      '🌸',
                      '📸',
                      '🎂',
                      '🌙',
                      '☕',
                      '💌',
                      '🤍',
                      '🌈',
                      '🦋',
                      '🎓',
                      '😂',
                      '🥳',
                      '🌊',
                      '🍰',
                      '🎶',
                      '🪩',
                      '🏡',
                      '🌷',
                    ]
                    .map(
                      (v) => ChoiceChip(
                        label: Text(v),
                        selected: emoji == v,
                        onSelected: (_) => setState(() => emoji = v),
                      ),
                    )
                    .toList(),
          ),
          if (!widget.letter) ...[
            const SizedBox(height: 12),
            OutlinedButton.icon(
              onPressed: busy ? null : pick,
              icon: const Icon(Icons.add_photo_alternate_outlined),
              label: Text('Add photos · ${photos.length}/10'),
            ),
            Wrap(
              children: [
                for (var i = 0; i < photos.length; i++)
                  IconButton(
                    tooltip: 'Remove photo ${i + 1}',
                    onPressed: busy
                        ? null
                        : () => setState(() => photos.removeAt(i)),
                    icon: Image.memory(
                      photos[i],
                      width: 62,
                      height: 62,
                      fit: BoxFit.cover,
                    ),
                  ),
              ],
            ),
          ],
          if (error != null) Text(error!),
          const SizedBox(height: 12),
          FilledButton(
            onPressed: busy ? null : save,
            child: Text(
              busy
                  ? 'Please wait…'
                  : widget.letter
                  ? 'Send note'
                  : 'Save memory',
            ),
          ),
        ],
      ),
    ),
  );
}
