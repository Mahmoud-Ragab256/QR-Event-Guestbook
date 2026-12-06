import 'package:flutter_test/flutter_test.dart';
import 'package:gathernote/data/notebook.dart';
import 'package:uuid/uuid.dart';

void main() {
  const origin = String.fromEnvironment('TEST_URL');
  test(
    'mobile sessions save, share and accept a memory against the live API',
    () async {
      final a = NotebookApi(origin: Uri.parse(origin)),
          b = NotebookApi(origin: Uri.parse(origin));
      addTearDown(a.dispose);
      addTearDown(b.dispose);
      final author = NotebookRepository(a), reader = NotebookRepository(b);
      final suffix = const Uuid().v4().substring(0, 8);
      Future<void> signup(NotebookRepository repo, String name) async {
        await repo.account('register', {
          'name': name,
          'username': name,
          'email': '$name@example.test',
          'password': 'Test-only-123',
        });
        expect((await repo.account('me'))['username'], name);
      }

      await signup(author, 'owner_$suffix');
      await signup(reader, 'reader_$suffix');
      await author.send(
        text: 'Memory from Flutter',
        emoji: '✨',
        id: const Uuid().v4(),
      );
      final note = (await author.entries('mine', null)).$1.single;
      final link = await author.qr(note.id);
      await reader.openInvite(link.pathSegments.last);
      expect((await reader.entries('shared', null)).$1, isEmpty);
      final invite = (await reader.entries('invitations', null)).$1.single;
      await reader.decide(invite.id, true);
      expect((await reader.entries('shared', null)).$1.single.text, note.text);
      await b.call('auth/logout', method: 'POST');
      await expectLater(
        reader.account('me'),
        throwsA(isA<Problem>().having((e) => e.status, 'status', 401)),
      );
    },
    skip: origin.isEmpty
        ? 'Set TEST_URL to a running development server'
        : false,
  );
}
