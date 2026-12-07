typedef JsonMap = Map<String, dynamic>;

int jsonInt(dynamic value) {
  if (value is num) return value.round();
  return int.tryParse('$value') ?? 0;
}

double jsonDouble(dynamic value) {
  if (value is num) return value.toDouble();
  return double.tryParse('$value') ?? 0;
}

String jsonString(dynamic value, [String fallback = '']) {
  final text = '$value'.trim();
  return text == 'null' ? fallback : text;
}

bool jsonBool(dynamic value) => value == true || value == 1 || value == '1';

class UserModel {
  final String id;
  final String name;
  final String phone;
  final String email;
  final String role;
  final String status;
  final bool pinSet;
  final int balance;

  const UserModel({
    required this.id,
    required this.name,
    required this.phone,
    required this.email,
    required this.role,
    required this.status,
    required this.pinSet,
    required this.balance,
  });

  factory UserModel.fromJson(JsonMap json) {
    final rawWallet = json['wallet'];
    final wallet = rawWallet is Map ? Map<String, dynamic>.from(rawWallet) : <String, dynamic>{};
    return UserModel(
        id: jsonString(json['id']),
        name: jsonString(json['name'], 'Pengguna'),
        phone: jsonString(json['phone']),
        email: jsonString(json['email']),
        role: jsonString(json['role'], 'MEMBER'),
        status: jsonString(json['status'], 'ACTIVE'),
        pinSet: jsonBool(json['pinSet']),
        balance: jsonInt(wallet['balance'] ?? json['balance']),
      );
  }

  bool get isAdmin => role == 'ADMIN' || role == 'SUPERADMIN';
  String get firstName => name.split(RegExp(r'\s+')).first;
}

class CategoryModel {
  final String id;
  final String name;
  final String slug;
  final String type;
  final String description;
  final String icon;
  final int productCount;

  const CategoryModel({
    required this.id,
    required this.name,
    required this.slug,
    required this.type,
    required this.description,
    required this.icon,
    required this.productCount,
  });

  factory CategoryModel.fromJson(JsonMap json) => CategoryModel(
        id: jsonString(json['id']),
        name: jsonString(json['name']),
        slug: jsonString(json['slug']),
        type: jsonString(json['type'], 'PRABAYAR'),
        description: jsonString(json['description']),
        icon: jsonString(json['icon']),
        productCount: jsonInt(json['productCount']),
      );

  bool get isPostpaid => type == 'PASCABAYAR';
}

class ProductModel {
  final String id;
  final String categoryName;
  final String categorySlug;
  final String name;
  final String brand;
  final String family;
  final String operator;
  final String provider;
  final String type;
  final String description;
  final String validity;
  final int price;
  final int adminFee;
  final bool inStock;
  final bool requiresZone;
  final bool requiresInquiry;

  const ProductModel({
    required this.id,
    required this.categoryName,
    required this.categorySlug,
    required this.name,
    required this.brand,
    required this.family,
    required this.operator,
    required this.provider,
    required this.type,
    required this.description,
    required this.validity,
    required this.price,
    required this.adminFee,
    required this.inStock,
    required this.requiresZone,
    required this.requiresInquiry,
  });

  factory ProductModel.fromJson(JsonMap json) => ProductModel(
        id: jsonString(json['id']),
        categoryName: jsonString(json['categoryName']),
        categorySlug: jsonString(json['categorySlug']),
        name: jsonString(json['name']),
        brand: jsonString(json['brand']),
        family: jsonString(json['family']),
        operator: jsonString(json['operator'], 'OTHER'),
        provider: jsonString(json['provider']),
        type: jsonString(json['type']),
        description: jsonString(json['description']),
        validity: jsonString(json['validity']),
        price: jsonInt(json['price']),
        adminFee: jsonInt(json['adminFee']),
        inStock: jsonBool(json['inStock']),
        requiresZone: jsonBool(json['requiresZone']),
        requiresInquiry: jsonBool(json['requiresInquiry']),
      );
}

class ProviderModel {
  final String operator;
  final String brand;
  final int total;
  final int inStock;
  final int? minPrice;

  const ProviderModel({
    required this.operator,
    required this.brand,
    required this.total,
    required this.inStock,
    required this.minPrice,
  });

  factory ProviderModel.fromJson(JsonMap json) => ProviderModel(
        operator: jsonString(json['operator'], 'OTHER'),
        brand: jsonString(json['brand']),
        total: jsonInt(json['total']),
        inStock: jsonInt(json['inStock']),
        minPrice: json['minPrice'] == null ? null : jsonInt(json['minPrice']),
      );
}

class TransactionModel {
  final String refId;
  final String productName;
  final String productType;
  final String operator;
  final String customerNo;
  final String customerName;
  final int sellPrice;
  final String status;
  final String sn;
  final String providerRef;
  final String paymentMethod;
  final String payUrl;
  final String qrString;
  final String vaNumber;
  final String expiresAt;
  final String paidAt;
  final String completedAt;
  final String failureReason;
  final String createdAt;
  final bool refunded;

  const TransactionModel({
    required this.refId,
    required this.productName,
    required this.productType,
    required this.operator,
    required this.customerNo,
    required this.customerName,
    required this.sellPrice,
    required this.status,
    required this.sn,
    required this.providerRef,
    required this.paymentMethod,
    required this.payUrl,
    required this.qrString,
    required this.vaNumber,
    required this.expiresAt,
    required this.paidAt,
    required this.completedAt,
    required this.failureReason,
    required this.createdAt,
    required this.refunded,
  });

  factory TransactionModel.fromJson(JsonMap json) => TransactionModel(
        refId: jsonString(json['refId']),
        productName: jsonString(json['productName']),
        productType: jsonString(json['productType']),
        operator: jsonString(json['operator'], 'OTHER'),
        customerNo: jsonString(json['customerNo']),
        customerName: jsonString(json['customerName']),
        sellPrice: jsonInt(json['sellPrice']),
        status: jsonString(json['status']),
        sn: jsonString(json['sn']),
        providerRef: jsonString(json['providerRef']),
        paymentMethod: jsonString(json['paymentMethod']),
        payUrl: jsonString(json['payUrl']),
        qrString: jsonString(json['qrString']),
        vaNumber: jsonString(json['vaNumber']),
        expiresAt: jsonString(json['expiresAt']),
        paidAt: jsonString(json['paidAt']),
        completedAt: jsonString(json['completedAt']),
        failureReason: jsonString(json['failureReason']),
        createdAt: jsonString(json['createdAt']),
        refunded: jsonBool(json['refunded']),
      );

  bool get isPlnToken => productType == 'PLN_TOKEN';
}

class MutationModel {
  final String type;
  final int amount;
  final int balanceAfter;
  final String description;
  final String createdAt;

  const MutationModel({
    required this.type,
    required this.amount,
    required this.balanceAfter,
    required this.description,
    required this.createdAt,
  });

  factory MutationModel.fromJson(JsonMap json) => MutationModel(
        type: jsonString(json['type']),
        amount: jsonInt(json['amount']),
        balanceAfter: jsonInt(json['balanceAfter']),
        description: jsonString(json['description']),
        createdAt: jsonString(json['createdAt']),
      );
}

class DepositMethodModel {
  final String id;
  final String group;
  final String label;
  final String shortLabel;
  final String provider;
  final String account;
  final String accountName;
  final String note;

  const DepositMethodModel({
    required this.id,
    required this.group,
    required this.label,
    required this.shortLabel,
    required this.provider,
    required this.account,
    required this.accountName,
    required this.note,
  });

  factory DepositMethodModel.fromJson(JsonMap json) => DepositMethodModel(
        id: jsonString(json['id']),
        group: jsonString(json['group']),
        label: jsonString(json['label']),
        shortLabel: jsonString(json['short']),
        provider: jsonString(json['provider']),
        account: jsonString(json['account']),
        accountName: jsonString(json['accountName']),
        note: jsonString(json['note']),
      );
}

class DepositModel {
  final String refId;
  final String method;
  final int amount;
  final int totalAmount;
  final int uniqueCode;
  final String status;
  final String payUrl;
  final String vaNumber;
  final String qrString;
  final String instructions;
  final String note;
  final String expiresAt;
  final String createdAt;

  const DepositModel({
    required this.refId,
    required this.method,
    required this.amount,
    required this.totalAmount,
    required this.uniqueCode,
    required this.status,
    required this.payUrl,
    required this.vaNumber,
    required this.qrString,
    required this.instructions,
    required this.note,
    required this.expiresAt,
    required this.createdAt,
  });

  factory DepositModel.fromJson(JsonMap json) => DepositModel(
        refId: jsonString(json['refId']),
        method: jsonString(json['method']),
        amount: jsonInt(json['amount']),
        totalAmount: jsonInt(json['totalAmount']),
        uniqueCode: jsonInt(json['uniqueCode']),
        status: jsonString(json['status']),
        payUrl: jsonString(json['payUrl']),
        vaNumber: jsonString(json['vaNumber']),
        qrString: jsonString(json['qrString']),
        instructions: jsonString(json['instructions']),
        note: jsonString(json['note']),
        expiresAt: jsonString(json['expiresAt']),
        createdAt: jsonString(json['createdAt']),
      );
}

class BannerModel {
  final String id;
  final String title;
  final String subtitle;
  final String badge;
  final String imageUrl;
  final String linkUrl;

  const BannerModel({required this.id, required this.title, required this.subtitle, required this.badge, required this.imageUrl, required this.linkUrl});

  factory BannerModel.fromJson(JsonMap json) => BannerModel(
        id: jsonString(json['id']),
        title: jsonString(json['title']),
        subtitle: jsonString(json['subtitle']),
        badge: jsonString(json['badge']),
        imageUrl: jsonString(json['imageUrl']),
        linkUrl: jsonString(json['linkUrl']),
      );
}
