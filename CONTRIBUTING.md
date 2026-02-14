# Contributing to brainwash

Thanks for your interest in contributing!

## Development Setup

```bash
# Clone the repo
git clone https://github.com/klabo/brainwash.git
cd brainwash

# Install dependencies
npm install

# Build
npm run build

# Run locally
npm run dev -- [command]
```

## Commands

```bash
npm run dev -- list              # List context files
npm run dev -- show soul         # Show SOUL.md
npm run dev -- audit             # Audit conventions
npm run dev -- --help            # See all commands
```

## Project Structure

```
src/
├── cli.ts           # Main CLI entry
└── lib/
    ├── workspace.ts # Workspace discovery
    ├── audit.ts     # Convention validation
    ├── avatar.ts    # Avatar prompt generation
    ├── files.ts     # File operations
    └── types.ts     # TypeScript types
templates/           # Default file templates
skill/              # OpenClaw skill integration
```

## Adding New Commands

1. Add command to `src/cli.ts`
2. Add helper functions to appropriate file in `src/lib/`
3. Rebuild: `npm run build`

## Testing

Run against different workspaces:

```bash
npm run dev -- list --workspace ~/.openclaw/workspace
npm run dev -- audit --workspace ~/personas/bitcoin
```

## License

By contributing, you agree that your contributions will be licensed under the MIT License.
