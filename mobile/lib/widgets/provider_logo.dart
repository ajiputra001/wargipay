import 'package:flutter/material.dart';

import 'ui.dart';

/// Logo operator / brand layanan (Telkomsel, Indosat, Netflix, …).
///
/// Memakai berkas resmi di `assets/brand/providers/`. Bila brand belum punya
/// berkas (mis. ribuan judul game), widget jatuh ke ubin inisial [OperatorLogo]
/// supaya tampilan tetap konsisten.
class ProviderLogo extends StatelessWidget {
  final String id;
  final double height;
  final bool boxed;

  const ProviderLogo({super.key, required this.id, this.height = 46, this.boxed = true});

  static const Map<String, String> _files = {
    "telkomsel": "assets/brand/providers/telkomsel.png",
    "indosat": "assets/brand/providers/indosat.png",
    "tri": "assets/brand/providers/tri.png",
    "axis": "assets/brand/providers/axis.png",
    "xl": "assets/brand/providers/xl.png",
    "smartfren": "assets/brand/providers/smartfren.png",
    "netflix": "assets/brand/providers/netflix.png",
    "bstation": "assets/brand/providers/bstation.png",
    "disney": "assets/brand/providers/disney.png",
    "iqiyi": "assets/brand/providers/iqiyi.png",
    "prime": "assets/brand/providers/prime.png",
    "spotify": "assets/brand/providers/spotify.png",
    "vidio": "assets/brand/providers/vidio.png",
    "viu": "assets/brand/providers/viu.png",
    "wetv": "assets/brand/providers/wetv.png",
    "youtube": "assets/brand/providers/youtube.png",
    "dana": "assets/brand/providers/dana.png",
    "gopay": "assets/brand/providers/gopay.png",
    "ovo": "assets/brand/providers/ovo.png",
    "shopeepay": "assets/brand/providers/shopeepay.png",
    "chatgpt": "assets/brand/providers/chatgpt.png",
    "gemini": "assets/brand/providers/gemini.png",
    "canva": "assets/brand/providers/canva.png",
    "capcut": "assets/brand/providers/capcut.png",
    "telegram": "assets/brand/providers/telegram.png",
    "perplexity": "assets/brand/providers/perplexity.png",
    "picsart": "assets/brand/providers/picsart.png",
    "mobilelegends": "assets/brand/providers/mobilelegends.png",
    "freefire": "assets/brand/providers/freefire.png",
    "honkaistarrail": "assets/brand/providers/honkaistarrail.png",
    "honkaiimpact": "assets/brand/providers/honkaiimpact.png",
    "revelation": "assets/brand/providers/revelation.png",
    "valorant": "assets/brand/providers/valorant.png",
    "metalslug": "assets/brand/providers/metalslug.png",
    "psn": "assets/brand/providers/psn.png",
    "arenabreakout": "assets/brand/providers/arenabreakout.png",
    "steam": "assets/brand/providers/steam.png",
    "ragnarokx": "assets/brand/providers/ragnarokx.png",
    "identityv": "assets/brand/providers/identityv.png",
    "zepeto": "assets/brand/providers/zepeto.png",
    "bloodstrike": "assets/brand/providers/bloodstrike.png",
    "lordsmobile": "assets/brand/providers/lordsmobile.png",
    "roblox": "assets/brand/providers/roblox.png",
    "deltaforce": "assets/brand/providers/deltaforce.png",
    "eggyparty": "assets/brand/providers/eggyparty.png",
    "leagueoflegends": "assets/brand/providers/leagueoflegends.png",
    "dragonheir": "assets/brand/providers/dragonheir.png",
    "undawn": "assets/brand/providers/undawn.png",
  };

  /// Cocokkan id/brand ke nama berkas. Urutan penting: cek yang paling spesifik.
  static String? fileFor(String raw) {
    final key = raw.toUpperCase().replaceAll(RegExp(r"[^A-Z0-9]"), "");
    if (key.isEmpty) return null;

    if (key.contains("TELKOMSEL") || key.contains("TSEL")) return _files["telkomsel"];
    if (key.contains("INDOSAT") || key.contains("ISAT") || key.contains("IM3")) {
      return _files["indosat"];
    }
    if (key == "TRI" || key.contains("TRIINDONESIA")) return _files["tri"];
    if (key.startsWith("AXIS")) return _files["axis"];
    if (key == "XL" || key.contains("XLAXIATA")) return _files["xl"];
    if (key.contains("SMARTFREN") || key.contains("SMART")) return _files["smartfren"];

    // ── Game teratas (20 judul) ──────────────────────────────────────────
    if (key.contains("LORDSMOBILE")) return _files["lordsmobile"];
    if (key.contains("MOBILELEGENDS")) return _files["mobilelegends"];
    if (key.contains("FREEFIRE")) return _files["freefire"];
    if (key.contains("HONKAISTARRAIL")) return _files["honkaistarrail"];
    if (key.contains("HONKAI")) return _files["honkaiimpact"];
    if (key.contains("REVELATION")) return _files["revelation"];
    if (key.contains("VALORANT")) return _files["valorant"];
    if (key.contains("METALSLUG")) return _files["metalslug"];
    if (key.contains("PSN") || key.contains("PLAYSTATION")) return _files["psn"];
    if (key.contains("ARENABREAKOUT")) return _files["arenabreakout"];
    if (key.contains("DELTAFORCE")) return _files["deltaforce"];
    if (key.contains("STEAM")) return _files["steam"];
    if (key.contains("RAGNAROK")) return _files["ragnarokx"];
    if (key.contains("IDENTITYV") || key == "IDV") return _files["identityv"];
    if (key.contains("ZEPETO")) return _files["zepeto"];
    if (key.contains("BLOODSTRIKE")) return _files["bloodstrike"];
    if (key.contains("ROBLOX")) return _files["roblox"];
    if (key.contains("EGGYPARTY")) return _files["eggyparty"];
    if (key.contains("LEAGUEOFLEGENDS") || key.contains("WILDRIFT")) {
      return _files["leagueoflegends"];
    }
    if (key.contains("DRAGONHEIR")) return _files["dragonheir"];
    if (key.contains("UNDAWN")) return _files["undaun"] ?? _files["undawn"];

    if (key.contains("CHATGPT") || key.contains("OPENAI")) return _files["chatgpt"];
    if (key.contains("GEMINI")) return _files["gemini"];
    if (key.contains("CANVA")) return _files["canva"];
    if (key.contains("CAPCUT")) return _files["capcut"];
    if (key.contains("TELEGRAM")) return _files["telegram"];
    if (key.contains("PERPLEXITY")) return _files["perplexity"];
    if (key.contains("PICSART")) return _files["picsart"];

    if (key.contains("NETFLIX")) return _files["netflix"];
    if (key.contains("BSTATION") || key.contains("BSTAT")) return _files["bstation"];
    if (key.contains("DISNEY")) return _files["disney"];
    if (key.contains("IQIYI")) return _files["iqiyi"];
    if (key.contains("PRIME") || (key.contains("AMAZON") && key.contains("VIDEO"))) {
      return _files["prime"];
    }
    if (key.contains("SPOTIFY")) return _files["spotify"];
    if (key.contains("VIDIO")) return _files["vidio"];
    if (key.startsWith("VIU") || key.contains("VIUPREMIUM")) return _files["viu"];
    if (key.contains("WETV")) return _files["wetv"];
    if (key.contains("YOUTUBE")) return _files["youtube"];

    if (key.contains("DANA")) return _files["dana"];
    if (key.contains("GOPAY") || key.contains("GOJEK")) return _files["gopay"];
    if (key == "OVO" || key.contains("OVO")) return _files["ovo"];
    if (key.contains("SHOPEEPAY") || key.contains("SHOPEE")) return _files["shopeepay"];
    return null;
  }

  @override
  Widget build(BuildContext context) {
    final asset = fileFor(id);
    if (asset == null) {
      return OperatorLogo(operatorId: id.toUpperCase(), size: height);
    }

    final width = height * 2.0;
    final content = Image.asset(
      asset,
      fit: BoxFit.contain,
      filterQuality: FilterQuality.medium,
      errorBuilder: (_, __, ___) => OperatorLogo(operatorId: id.toUpperCase(), size: height),
    );

    if (!boxed) return SizedBox(width: width, height: height, child: content);

    return Container(
      width: width,
      height: height,
      padding: EdgeInsets.symmetric(horizontal: height * 0.14, vertical: height * 0.1),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(height * 0.24),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: content,
    );
  }
}
