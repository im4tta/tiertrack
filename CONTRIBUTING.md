# Contributing to TierTrack

Thank you for your interest in contributing to TierTrack! This guide will help you get started with contributing to our project.

## 🚀 Getting Started

### Prerequisites

- Node.js 20 or higher
- npm or yarn
- Git
- A code editor (we recommend VS Code)

### Setup

1. **Fork the repository**
   ```bash
   # Fork the repository on GitHub, then clone your fork
   git clone https://github.com/your-username/tiertrack.git
   cd tiertrack
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment**
   ```bash
   cp .env.example .env
   # Edit .env with your development configuration
   ```

4. **Start development**
   ```bash
   npm run dev
   ```

## 🏗️ Development Workflow

### 1. Create a Branch

```bash
# Create a new feature branch
git checkout -b feature/your-feature-name

# Or a bug fix branch
git checkout -b fix/bug-description
```

### 2. Make Changes

- Follow the existing code style
- Add tests for new features
- Update documentation as needed
- Ensure all tests pass

### 3. Test Your Changes

```bash
# Run type checking
npm run lint

# Build the project
npm run build

# Test the application
npm run dev
```

### 4. Commit Your Changes

```bash
# Stage your changes
git add .

# Commit with a descriptive message
git commit -m "feat: add new feature description"

# Use conventional commit messages:
# feat: new feature
# fix: bug fix
# docs: documentation
# style: formatting
# refactor: code refactoring
# test: tests
# chore: build process or auxiliary tool changes
```

### 5. Push and Create Pull Request

```bash
# Push to your fork
git push origin feature/your-feature-name

# Create a pull request on GitHub
```

## 📝 Code Style Guidelines

### TypeScript

- Use TypeScript for all new code
- Provide proper type annotations
- Avoid `any` types when possible
- Use interfaces for object shapes

### React Components

- Use functional components with hooks
- Follow the existing component structure
- Use proper TypeScript props
- Add JSDoc comments for complex logic

### CSS/Styling

- Use Tailwind CSS classes
- Follow the existing design system
- Maintain consistency with dark/light themes
- Use responsive design patterns

### File Organization

```
src/
├── components/          # Reusable components
├── lib/               # Utilities and helpers
├── routes/            # Page components
└── types/             # TypeScript type definitions
```

## 🧪 Testing

### Running Tests

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage
```

### Writing Tests

- Test components and utilities
- Use descriptive test names
- Test both happy path and edge cases
- Mock external dependencies

## 🐛 Bug Reports

When reporting bugs, please include:

1. **Description**: Clear description of the issue
2. **Steps to Reproduce**: Detailed steps to reproduce the bug
3. **Expected Behavior**: What you expected to happen
4. **Actual Behavior**: What actually happened
5. **Environment**: Browser, OS, and version information
6. **Screenshots**: If applicable, include screenshots

### Bug Report Template

```markdown
## Bug Description
Brief description of the bug

## Steps to Reproduce
1. Go to...
2. Click on...
3. See error

## Expected Behavior
What you expected to happen

## Actual Behavior
What actually happened

## Environment
- OS: [e.g. Windows 11, macOS 13.0]
- Browser: [e.g. Chrome 108, Firefox 107]
- Version: [e.g. 1.0.0]

## Additional Context
Add any other context about the problem here
```

## ✨ Feature Requests

We welcome feature requests! Please:

1. Check existing issues first
2. Provide a clear description of the feature
3. Explain the use case and benefits
4. Consider if it fits the project scope

### Feature Request Template

```markdown
## Feature Description
Clear and concise description of the feature

## Use Case
Explain why this feature is needed

## Proposed Solution
How you envision this feature working

## Alternatives Considered
Other approaches you've considered

## Additional Context
Any other relevant information
```

## 📖 Documentation

### Updating Documentation

- Keep README.md up to date
- Update API documentation
- Add code comments for complex logic
- Create examples for new features

### Documentation Style

- Use clear, concise language
- Include code examples
- Add screenshots where helpful
- Follow Markdown formatting standards

## 🔧 Development Tools

### Recommended VS Code Extensions

- TypeScript and JavaScript Language Features
- Tailwind CSS IntelliSense
- Prettier - Code formatter
- ESLint
- GitLens

### Useful Commands

```bash
# Format code
npm run format

# Check for issues
npm run lint

# Build project
npm run build

# Clean build artifacts
npm run clean
```

## 🤝 Code Review Process

### Reviewing Pull Requests

When reviewing PRs:

1. **Code Quality**: Check for clean, readable code
2. **Functionality**: Ensure the code works as intended
3. **Tests**: Verify tests are included and passing
4. **Documentation**: Check if docs need updates
5. **Performance**: Consider performance implications

### Getting Your PR Merged

1. Address all review feedback
2. Ensure all tests pass
3. Update documentation as needed
4. Keep the PR focused and manageable
5. Be responsive to reviewer comments

## 🎯 Release Process

### Version Management

We follow [Semantic Versioning](https://semver.org/):

- **Major**: Breaking changes
- **Minor**: New features (backward compatible)
- **Patch**: Bug fixes (backward compatible)

### Release Checklist

- [ ] All tests pass
- [ ] Documentation is updated
- [ ] CHANGELOG.md is updated
- [ ] Version is bumped
- [ ] Tag is created
- [ ] Release notes are written

## 📞 Getting Help

- **Discord**: Join our community for real-time help
- **GitHub Issues**: For bugs and feature requests
- **Documentation**: Check our docs first
- **Email**: support@tiertrack.dev for support inquiries

## 🙏 Recognition

Contributors are recognized in:

- README.md contributors section
- Release notes
- Annual contributor highlights
- Special contributor badges in Discord

## 📄 Code of Conduct

Please be respectful and inclusive:

- Use welcoming and inclusive language
- Be respectful of differing viewpoints
- Focus on what is best for the community
- Show empathy towards other community members

## 🔄 Continuous Integration

Our CI/CD pipeline includes:

- Automated testing on multiple platforms
- Code quality checks
- Security vulnerability scanning
- Automated deployment for main branch

---

Thank you for contributing to TierTrack! Your contributions help make this project better for everyone. 🚀
