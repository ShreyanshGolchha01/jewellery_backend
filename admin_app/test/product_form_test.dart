import 'package:admin_app/features/products/presentation/product_form_dialog.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('product form validates required fields', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: ProductFormDialog(
            categories: [
              {'category_id': 1, 'name_default': 'Rings'},
            ],
            metals: [
              {'metal_id': 1, 'metal_code': 'Gold22K'},
            ],
          ),
        ),
      ),
    );

    await tester.tap(find.text('Save'));
    await tester.pumpAndSettle();

    expect(find.text('Product code is required'), findsOneWidget);
    expect(find.text('Product name is required'), findsOneWidget);
    expect(find.text('Description is required'), findsOneWidget);
  });
}
