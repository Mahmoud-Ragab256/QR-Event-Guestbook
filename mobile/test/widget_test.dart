import 'package:flutter_test/flutter_test.dart';
import 'package:gathernote/data/notebook.dart';
import 'package:gathernote/ui/access.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  testWidgets(
    'Sign up requests a username and sign in only asks for credentials',
    (tester) async {
      final api = NotebookApi(origin: Uri.parse('https://example.test'));
      addTearDown(api.dispose);
      await tester.pumpWidget(
        MaterialApp(
          home: Access(
            repo: NotebookRepository(api),
            onAccount: (_) {},
            onServer: () {},
          ),
        ),
      );
      expect(find.text('Username'), findsNothing);
      await tester.tap(find.text('Sign up'));
      await tester.pumpAndSettle();
      expect(find.text('Username'), findsOneWidget);
      expect(find.text('Your name'), findsOneWidget);
    },
  );
  test('Shared photos reference the original memory and preserve its creation date', () {
    final note = Entry.from({
      '_id': 'invite',
      'memory': 'original',
      'photoCount': 4,
      'memoryDate': '2026-06-01T00:00:00Z',
    });
    expect(note.memoryId, 'original');
    expect(note.photos, 4);
    expect(note.date?.month, 6);
  });
}
