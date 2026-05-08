# Changelog

All notable changes to TierTrack will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Initial release of TierTrack
- 3-level resource hierarchy (Email → Service → Project)
- Interactive flow map with drag-and-drop
- Real-time synchronization with Firebase Firestore
- Support for 35+ service types
- Status tracking with auto-reminders
- Dark/Light theme support
- PWA with push notifications
- Mobile-responsive design

### Features
- **Resource Management**
  - Create, edit, and delete resources
  - Hierarchical organization with parent-child relationships
  - Bulk operations for efficiency
  - Import/export functionality

- **Flow Visualization**
  - Interactive node-based canvas
  - Keyboard shortcuts for power users
  - Zoom and pan controls
  - Auto-layout algorithms
  - Visual connections between resources

- **Status Tracking**
  - Four status levels: Ok, Warning, Paused, Error
  - Visual indicators with colors and animations
  - 7-day auto-reminders for paused resources
  - Manual resume scheduling

- **Authentication & Security**
  - Firebase Auth with Google provider
  - Email verification required
  - User data isolation
  - Environment-based configuration

- **Notifications**
  - Web push notifications
  - PWA support
  - Permission management
  - Subscription handling

### Technical
- **Frontend**
  - React 19 with TypeScript
  - Zustand for state management
  - Tailwind CSS for styling
  - Motion for animations
  - Lucide React for icons

- **Backend**
  - Express server for production
  - Firebase Admin SDK
  - PostgreSQL support with Neon
  - Web Push API integration
  - Cron jobs for reminders

- **Development**
  - Vite for fast development
  - ESLint and TypeScript checking
  - Build optimization
  - Environment configuration

## [1.0.0] - 2026-05-08

### Added
- Initial public release
- Complete feature set for free tier resource management
- Comprehensive documentation
- MIT License
- Contributing guidelines

### Security
- Firestore security rules implemented
- User data isolation enforced
- Environment variable best practices
- No hardcoded credentials

### Documentation
- Comprehensive README with setup instructions
- API documentation
- Contributing guidelines
- Security best practices guide

---

## Version History

### Future Plans

#### [1.1.0] - Planned
- Mobile app (React Native)
- Advanced analytics dashboard
- Custom integrations API
- Resource cost tracking

#### [1.2.0] - Planned
- Team collaboration features
- Automated resource discovery
- Advanced filtering and search
- Export to multiple formats

#### [2.0.0] - Planned
- Multi-tenant support
- Advanced permission system
- Plugin architecture
- Enterprise features

---

## Support

For questions, bug reports, or feature requests, please:

- 📧 Email: support@tiertrack.dev
- 💬 Discord: [Join our community](https://discord.gg/tiertrack)
- 🐛 Issues: [GitHub Issues](https://github.com/your-username/tiertrack/issues)
- 📖 Docs: [Documentation](https://docs.tiertrack.dev)

---

**Thank you for using TierTrack! 🚀**
