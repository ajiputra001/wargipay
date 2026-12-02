/// Info operator & deteksi prefix nomor — port dari src/lib/operators.ts
class OperatorInfo {
  final String id, name, short, color, bg;
  final List<String> prefixes;
  const OperatorInfo({
    required this.id, required this.name, required this.short,
    required this.color, required this.bg, required this.prefixes,
  });
}

const kOperators = <OperatorInfo>[
  OperatorInfo(id: "TELKOMSEL", name: "Telkomsel", short: "TSEL", color: "#E11D48", bg: "#FFF1F2",
      prefixes: ["0811", "0812", "0813", "0821", "0822", "0823", "0851", "0852", "0853"]),
  OperatorInfo(id: "INDOSAT", name: "Indosat Ooredoo", short: "ISAT", color: "#F59E0B", bg: "#FFFBEB",
      prefixes: ["0814", "0815", "0816", "0855", "0856", "0857", "0858"]),
  OperatorInfo(id: "XL", name: "XL Axiata", short: "XL", color: "#2563EB", bg: "#EFF6FF",
      prefixes: ["0817", "0818", "0819", "0859", "0877", "0878"]),
  OperatorInfo(id: "AXIS", name: "AXIS", short: "AXIS", color: "#7C3AED", bg: "#F5F3FF",
      prefixes: ["0831", "0832", "0833", "0838"]),
  OperatorInfo(id: "TRI", name: "Tri Indonesia", short: "TRI", color: "#DB2777", bg: "#FDF2F8",
      prefixes: ["0895", "0896", "0897", "0898", "0899"]),
  OperatorInfo(id: "SMARTFREN", name: "Smartfren", short: "SMART", color: "#EA580C", bg: "#FFF7ED",
      prefixes: ["0881", "0882", "0883", "0884", "0885", "0886", "0887", "0888", "0889"]),
];

OperatorInfo? detectOperator(String phone) {
  final digits = phone.replaceAll(RegExp(r'\D'), '');
  if (digits.length < 4) return null;
  for (final op in kOperators) {
    for (final prefix in op.prefixes) {
      if (digits.startsWith(prefix)) return op;
    }
  }
  return null;
}

/// Normalisasi nomor Indonesia → 08xxxxxxxxxx
String normalizePhone(String input) {
  var v = input.replaceAll(RegExp(r'[\s\-().]'), '');
  if (v.startsWith('+62')) v = '0${v.substring(3)}';
  else if (v.startsWith('62')) v = '0${v.substring(2)}';
  else if (v.startsWith('8')) v = '0$v';
  return v.replaceAll(RegExp(r'\D'), '');
}

bool isValidPhone(String input) {
  final phone = normalizePhone(input);
  return RegExp(r'^08[1-9][0-9]{7,10}$').hasMatch(phone);
}
