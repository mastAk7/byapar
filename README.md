# Byapar - Jewellers Business Management

A simplified React Native app with Expo for jewellery business management.

## 📋 Overview

Byapar is a mobile-first management system for jewellery businesses. This simplified version includes a basic navigation flow: Welcome → Onboarding → Home.

## 🏗️ Architecture

Clean, simple project structure focused on essential screens and navigation.

### Key Technologies

- **React Native** (TypeScript)
- **Expo**
- **React Navigation** (Stack Navigator)
- **React Native Safe Area Context**

## 📁 Project Structure

```
Byapar/
├── app/
│   └── index.tsx          # App entry point
├── src/
│   ├── navigation/
│   │   └── AppNavigator.tsx   # Main navigation flow
│   └── screens/
│       ├── WelcomeScreen.tsx
│       ├── OnboardingScreen.tsx
│       └── HomeScreen.tsx
└── package.json
```

## 🚀 Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```

2. Start the development server:
   ```bash
   npm start
   ```

3. Run on Android:
   ```bash
   npm run android
   ```

4. Run on iOS:
   ```bash
   npm run ios
   ```

## 📱 Navigation Flow

```
WelcomeScreen → OnboardingScreen → HomeScreen
```

- **WelcomeScreen**: First screen with app logo and "Get Started" button
- **OnboardingScreen**: Introduces app features, skip or next button
- **HomeScreen**: Main dashboard with gold rate display and menu items

## 🛠️ Technologies Used

- React Native
- Expo
- React Navigation (Stack)
- TypeScript
- @expo/vector-icons

## 🎯 Core Features

### Authentication
- Mobile/Email login
- OTP verification
- Subscription management (Free/Premium)

### Dashboard
- Current Gold/Silver/Cash balance
- Pending receivables & payables
- Quick stats and insights

### Inventory Management
- Initial inventory setup
- Track gold/silver/cash quantities
- Purity and weight tracking

### Transactions
- Sales (to customers)
- Purchases (from wholesalers/customers)
- Partial payments
- Pending payment tracking

### Customer & Wholesaler Management
- CRUD operations
- Transaction history
- Search by name/phone

### Billing
- Itemised bill generation
- Gold/Silver purity, weight, rate
- Making charges
- PDF generation

### Reports
- Daily / Weekly / Monthly / Yearly reports
- Filter by customer, city, date
- Export capabilities

### Notifications
- Pending payment reminders
- Overdue payment alerts

### Backup & Restore
- Manual cloud backup (AWS S3 / Google Drive)
- Restore on new device
- Encrypted backups

## 🚀 Getting Started

### Prerequisites

- Node.js (v16+)
- React Native development environment
- Android Studio (for Android development)
- Xcode (for iOS development, macOS only)

### Installation

```bash
# Install dependencies
npm install

# For iOS (macOS only)
cd ios && pod install && cd ..

# Run on Android
npm run android

# Run on iOS (macOS only)
npm run ios
```

## 🧪 Testing

```bash
# Run all tests
npm test

# Run tests in watch mode
npm test:watch

# Run tests with coverage
npm test:coverage
```

## 📱 Development Guidelines

1. **Feature Development**: Create features in `/src/features/` following the established structure
2. **Code Style**: Follow TypeScript best practices and ESLint rules
3. **State Management**: Use Redux Toolkit for global state
4. **Database**: Use repository pattern for all database operations
5. **Testing**: Write tests for services, repositories, and critical components

## 🔒 Security

- Sensitive data is encrypted using AES-256
- Encryption keys stored in secure storage (Keychain/Keystore)
- Backup files are encrypted before upload
- No sensitive data in logs or error messages

## 📦 Build & Deployment

```bash
# Android
npm run build:android

# iOS (macOS only)
npm run build:ios
```

## 🤝 Contributing

1. Follow the established architecture and folder structure
2. Write tests for new features
3. Update documentation as needed
4. Follow the coding standards and best practices

## 📄 License

[Your License Here]

## 📞 Support

For issues and questions, please [create an issue](../../issues).

---

**Note**: This is an Android-first application. iOS compatibility will be added in future releases.
