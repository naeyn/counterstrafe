import { Link } from 'react-router-dom';
import { Upload, Play, Users, Zap, Target, BarChart3, ArrowRight, ArrowUpRight, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function LandingPage() {
  return (
    <div className="relative">
      {/* Hero Section - Full viewport, editorial spacing */}
      <section className="relative min-h-[100vh] flex items-center bg-mesh-premium">
        {/* Tactical grid overlay */}
        <div className="absolute inset-0 tactical-grid opacity-30" />

        <div className="container relative z-10 py-20">
          <div className="max-w-4xl stagger-children">
            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-border bg-card/50 backdrop-blur-sm text-sm text-muted-foreground mb-10">
              <Target className="h-3.5 w-3.5 text-primary" />
              <span className="font-medium">CS2 Demo Analysis Platform</span>
            </div>

            {/* Headline - Display typography */}
            <h1 className="text-display font-bold tracking-[-0.04em] leading-none mb-8 text-foreground">
              Analyze your
              <br />
              <span className="text-primary">CS2 demos</span>
            </h1>

            {/* Subheadline - Generous spacing */}
            <p className="text-xl text-muted-foreground mb-14 max-w-2xl leading-relaxed">
              Upload your demo files and get instant access to round-by-round
              replays, player statistics, and detailed event analysis.
            </p>

            {/* CTAs - Premium button styling */}
            <div className="flex flex-col sm:flex-row items-start gap-4">
              <Button asChild size="lg" className="text-base px-8 h-12">
                <Link to="/demos">
                  <Upload className="h-5 w-5" />
                  Upload Demo
                </Link>
              </Button>
              <Button asChild variant="ghost" size="lg" className="text-base px-8 h-12 group">
                <Link to="/demos">
                  View Library
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </Button>
            </div>
          </div>
        </div>

        {/* Gradient fade to features */}
        <div className="absolute bottom-0 left-0 right-0 h-40 bg-gradient-to-t from-background via-background/80 to-transparent pointer-events-none" />
      </section>

      {/* Features Section - Editorial 12-column grid */}
      <section className="py-32 bg-background">
        <div className="container">
          {/* Section header - offset for visual interest */}
          <div className="mb-20">
            <p className="text-micro uppercase tracking-widest text-primary font-medium mb-4">
              Features
            </p>
            <h2 className="text-4xl font-bold tracking-tight max-w-xl text-foreground">
              Everything you need to analyze your gameplay
            </h2>
          </div>

          {/* Feature grid - 3 column with generous gaps */}
          <div className="grid md:grid-cols-3 gap-x-8 gap-y-12">
            <FeatureCard
              icon={Play}
              title="Round-by-Round Replay"
              description="Watch every round with a 2D top-down view. See player positions, movements, and utility usage in real-time."
            />
            <FeatureCard
              icon={Users}
              title="Player Statistics"
              description="Track kills, deaths, assists, and more for every player. Compare performance across rounds and matches."
            />
            <FeatureCard
              icon={BarChart3}
              title="Event Timeline"
              description="Follow the action with a detailed kill feed showing headshots, wallbangs, and multi-kills as they happen."
            />
          </div>
        </div>
      </section>

      {/* How It Works - Numbered steps */}
      <section className="py-32 border-t border-border-subtle">
        <div className="container">
          <div className="mb-20">
            <p className="text-micro uppercase tracking-widest text-primary font-medium mb-4">
              How it works
            </p>
            <h2 className="text-4xl font-bold tracking-tight text-foreground">
              Get started in three steps
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-12">
            <StepCard
              number="01"
              title="Upload"
              description="Drag and drop your .dem file or click to browse. We support files up to 500MB."
            />
            <StepCard
              number="02"
              title="Process"
              description="Our parser extracts player data, round events, and positioning from your demo."
            />
            <StepCard
              number="03"
              title="Analyze"
              description="Watch the replay, review statistics, and gain insights into your gameplay."
            />
          </div>
        </div>
      </section>

      {/* CTA Section - Premium minimal */}
      <section className="py-32 border-t border-border-subtle">
        <div className="container">
          <div className="max-w-2xl">
            <Zap className="h-10 w-10 text-primary mb-8" />
            <h2 className="text-4xl font-bold tracking-tight mb-6 text-foreground">
              Ready to analyze?
            </h2>
            <p className="text-lg text-muted-foreground mb-10">
              Upload your first demo and see your matches like never before.
            </p>
            <Button asChild size="lg" className="text-base px-8 h-12 group">
              <Link to="/demos">
                Get Started
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}

function FeatureCard({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <div className="group">
      {/* Icon with subtle hover effect */}
      <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center mb-6 transition-colors duration-300 group-hover:bg-primary/15 group-hover:border-primary/30">
        <Icon className="h-5 w-5 text-primary" />
      </div>
      <h3 className="text-xl font-semibold mb-3 tracking-tight text-foreground">{title}</h3>
      <p className="text-muted-foreground leading-relaxed">{description}</p>
    </div>
  );
}

function StepCard({
  number,
  title,
  description,
}: {
  number: string;
  title: string;
  description: string;
}) {
  return (
    <div className="relative">
      {/* Large number - factory.ai style */}
      <span className="text-7xl font-bold text-border/50 leading-none mb-4 block">
        {number}
      </span>
      <h3 className="text-xl font-semibold mb-3 tracking-tight text-foreground">{title}</h3>
      <p className="text-muted-foreground leading-relaxed">{description}</p>
    </div>
  );
}
