import 'package:flutter/material.dart';

/// Dialog PIN 6 digit untuk konfirmasi pembelian.
/// Return: String? — PIN yang diketik, atau null jika dibatalkan.
Future<String?> showPinDialog(BuildContext context, {String title = "Masukkan PIN"}) {
  return showDialog<String>(
    context: context,
    barrierDismissible: false,
    builder: (context) => _PinDialog(title: title),
  );
}

class _PinDialog extends StatefulWidget {
  final String title;
  const _PinDialog({required this.title});
  @override
  State<_PinDialog> createState() => _PinDialogState();
}

class _PinDialogState extends State<_PinDialog> {
  final controller = TextEditingController();
  String? error;

  @override
  void dispose() {
    controller.dispose();
    super.dispose();
  }

  void submit() {
    final pin = controller.text.trim();
    if (pin.length != 6 || int.tryParse(pin) == null) {
      setState(() => error = "PIN harus 6 digit angka.");
      return;
    }
    Navigator.pop(context, pin);
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      title: Text(widget.title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900)),
      content: Column(mainAxisSize: MainAxisSize.min, children: [
        TextField(
          controller: controller,
          autofocus: true,
          obscureText: true,
          keyboardType: TextInputType.number,
          maxLength: 6,
          textAlign: TextAlign.center,
          style: const TextStyle(fontSize: 24, letterSpacing: 12, fontWeight: FontWeight.w800),
          decoration: InputDecoration(
            counterText: "",
            hintText: "••••••",
            errorText: error,
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
          ),
          onSubmitted: (_) => submit(),
        ),
        const SizedBox(height: 6),
        const Text("Jangan bagikan PIN kepada siapa pun.",
            style: TextStyle(fontSize: 10.5, color: Colors.grey)),
      ]),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context), child: const Text("Batal")),
        FilledButton(onPressed: submit, child: const Text("Konfirmasi")),
      ],
    );
  }
}
