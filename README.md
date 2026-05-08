# TierTrack

<div align="center">

![TierTrack Logo](public/icon.svg)

**A comprehensive free tier resource manager for developers**

Never lose track of your cloud infrastructure, services, and projects again.

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![React](https://img.shields.io/badge/react-19-61DAFB.svg)](https://reactjs.org/)
[![Firebase](https://img.shields.io/badge/firebase-12-FFCA28.svg)](https://firebase.google.com/)
[![TypeScript](https://img.shields.io/badge/typescript-5-3178C6.svg)](https://www.typescriptlang.org/)
[![Tailwind](https://img.shields.io/badge/tailwind-4-38B2AC.svg)](https://tailwindcss.com/)

[Live Demo](#) · [Report Bug](../../issues) · [Request Feature](../../issues)

</div>

## 🌟 Features

### 🏗️ **3-Level Resource Hierarchy**
- **Level 1**: Email accounts (e.g., `yourname@email.com`)
- **Level 2**: Services (Supabase, Neon, GitHub, Vercel, AWS, etc.)
- **Level 3**: Projects/Repos under each service

### 🎨 **Interactive Flow Map**
- Visual node-based canvas with drag-and-drop positioning
- Real-time collaboration and updates
- Keyboard shortcuts for power users
- Responsive design for mobile and desktop

### 🔄 **Real-time Sync**
- Firebase Firestore with live updates
- Multi-device synchronization
- Offline support with conflict resolution

### 📊 **Comprehensive Service Support**
35+ supported service types including:
- **Database**: Supabase, Neon, MongoDB, PlanetScale, Upstash
- **Hosting**: Vercel, Cloudflare, Railway, Render, Firebase
- **Git**: GitHub, GitLab, Bitbucket
- **AI/ML**: AIStudio, OpenAI, Anthropic, Cohere
- **Cloud**: AWS, GCP, Azure, DigitalOcean, Linode, Hetzner
- **Communication**: Telegram, Discord, Slack, Twilio, SendGrid
- **Tools**: Figma, Notion, Linear, DockerHub, NPM, PyPI
- **Payment**: Stripe

### 🎯 **Smart Status Tracking**
- **Ok**: Running normally
- **Warning**: Attention needed
- **Paused**: Temporarily suspended
- **Error**: Critical issues
- **Auto-reminders**: 7-day alerts for paused resources

### 🌙 **Modern UI/UX**
- Dark/Light theme support
- PWA with push notifications
- Responsive design
- Accessibility first

## 🚀 Quick Start

### Prerequisites

- Node.js 20 or higher
- npm or yarn
- Firebase project with Firestore enabled

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-username/tiertrack.git
   cd tiertrack
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

4. **Configure Firebase**
   ```bash
   cp firebase-applet-config.json.example firebase-applet-config.json
   # Add your Firebase project configuration
   ```

5. **Start development server**
   ```bash
   npm run dev
   ```

6. **Open your browser**
   Navigate to `http://localhost:3000`

## 📖 Configuration

### Environment Variables

Create a `.env` file based on `.env.example`:

```env
# Firebase Configuration
FIREBASE_SERVICE_ACCOUNT='{"type":"service_account","project_id":"your-project-id"}'

# Database (Optional - for PostgreSQL backend)
DATABASE_URL="postgresql://user:password@localhost:5432/tiertrack"

# Web Push Notifications
VAPID_PUBLIC_KEY="your-vapid-public-key"
VAPID_PRIVATE_KEY="your-vapid-private-key"
VAPID_EMAIL="admin@yourdomain.com"
VITE_VAPID_PUBLIC_KEY="your-vapid-public-key"

# Authentication
VITE_ALLOWED_EMAILS="user@example.com,other@example.com"
```

### Firebase Setup

1. Create a new Firebase project at [Firebase Console](https://console.firebase.google.com/)
2. Enable Firestore Database
3. Enable Authentication with Google provider
4. Download service account key:
   - Project Settings → Service Accounts → Generate New Private Key
5. Configure Firestore security rules (see `firestore.rules`)
6. Update `firebase-applet-config.json` with your project settings

## 🏗️ Project Structure

```
tiertrack/
├── src/
│   ├── components/          # Reusable UI components
│   │   ├── Sidebar.tsx    # Main navigation sidebar
│   │   └── TierTrackLogo.tsx
│   ├── lib/               # Utility libraries
│   │   ├── firebase.ts    # Firebase configuration
│   │   ├── firebase-error.ts
│   │   ├── notifications.ts
│   │   └── utils.ts
│   ├── routes/            # Page components
│   │   ├── Dashboard.tsx  # Main dashboard
│   │   ├── FlowMap.tsx    # Interactive flow visualization
│   │   └── Resources.tsx  # Resource management
│   ├── store.ts           # Zustand state management
│   ├── main.tsx           # App entry point
│   └── index.css          # Global styles
├── public/                # Static assets
│   ├── icon.svg           # App icon
│   ├── manifest.json      # PWA manifest
│   └── sw.js             # Service worker
├── server.ts              # Express server for production
├── firestore.rules        # Firebase security rules
├── firebase-blueprint.json # Data schema documentation
└── vercel.json           # Vercel deployment config
```

## 📊 Data Model

### Resource

```typescript
interface Resource {
  id: string;              // Unique identifier
  userId: string;          // Firebase Auth UID
  name: string;            // Display name
  type: ResourceType;      // Email, Supabase, GitHub, etc.
  status: ResourceStatus;  // Ok, Warning, Paused, Error
  x: number;               // Canvas position X
  y: number;               // Canvas position Y
  email?: string;          // Associated email (auto-derived)
  parentId?: string;       // Parent resource ID
  dashboardUrl?: string;   // External dashboard link
  description?: string;    // Optional notes
  pausedAt?: string;       // ISO timestamp when paused
  resumeBy?: string;       // ISO date for resume reminder
}
```

### Link

```typescript
interface Link {
  id: string;
  userId: string;
  sourceId: string;        // Parent resource ID
  targetId: string;        // Child resource ID
}
```

## 🔧 Development

### Available Scripts

```bash
# Development
npm run dev          # Start development server
npm run build        # Build for production
npm run preview      # Preview production build

# Utilities
npm run clean        # Clean build artifacts
npm run lint         # Run TypeScript checks
```

### Building for Production

```bash
npm run build
npm start
```

The production build creates:
- `dist/` - Frontend assets
- `dist/server.cjs` - Bundled server

## 🚀 Deployment

### Vercel (Recommended)

1. Connect your GitHub repository to Vercel
2. Set environment variables in Vercel dashboard
3. Deploy automatically on push to main branch

### Docker

```dockerfile
FROM node:20-alpine

WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production

COPY . .
RUN npm run build

EXPOSE 3000
CMD ["npm", "start"]
```

### Manual Deployment

```bash
# Build
npm run build

# Deploy
npm install -g serve
serve -s dist -l 3000
```

## 🔒 Security

- **Authentication**: Firebase Auth with email verification
- **Authorization**: User data isolation in Firestore
- **Input Validation**: Comprehensive validation and sanitization
- **Environment Variables**: Sensitive data properly externalized
- **HTTPS**: Enforced in production

## 🤝 Contributing

We welcome contributions! Please see our [Contributing Guide](CONTRIBUTING.md) for details.

### Development Workflow

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Code Style

- Use TypeScript for all new code
- Follow the existing code style
- Add tests for new features
- Update documentation as needed

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- [React](https://reactjs.org/) - UI framework
- [Firebase](https://firebase.google.com/) - Backend services
- [Tailwind CSS](https://tailwindcss.com/) - Styling
- [Zustand](https://github.com/pmndrs/zustand) - State management
- [Lucide](https://lucide.dev/) - Icons
- [Motion](https://motion.dev/) - Animations

## 📞 Support

- 📧 Email: support@tiertrack.dev
- 💬 Discord: [Join our community](https://discord.gg/tiertrack)
- 🐛 Issues: [GitHub Issues](../../issues)
- 📖 Docs: [Documentation](https://docs.tiertrack.dev)

## 🗺️ Roadmap

- [ ] Mobile app (React Native)
- [ ] Team collaboration features
- [ ] Advanced analytics dashboard
- [ ] Custom integrations
- [ ] API for third-party tools
- [ ] Resource cost tracking
- [ ] Automated resource discovery

---

<div align="center">

**[⬆ Back to top](#tiertrack)**

Made with ❤️ by the TierTrack team

</div>
