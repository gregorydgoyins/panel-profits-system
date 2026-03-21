# Panel Profits Widget Template

## Reference Widget: ComicOfTheDayWidget.tsx
**This is the canonical template for all widget styling.**

---

## Three-Tier Rimlight System

### Border Width Rules
| Tier | Border Width | Purpose |
|------|-------------|---------|
| **PRIMARY** | 3px | Widget container card |
| **SECONDARY** | 2px | Interior containers (cover wraps, info boxes) |
| **TERTIARY** | 2px | Clickable items, narrative boxes |

### Hover Behavior
All tiers have matching hover effects:
- Border color transitions to full opacity
- Box-shadow expands to match border width
- Smooth 0.15s transition

---

## Standard Color Scheme

### CTA Button Colors (FIXED - Use Everywhere)
```jsx
// PRIMARY CTA - Blue (#2563EB = bg-blue-600)
<Link className="bg-blue-600 cta-orange-rim ...">
  Trade
</Link>

// SECONDARY CTA - Brown (#8B7355)
<Link className="cta-orange-rim" style={{ backgroundColor: '#8B7355' }}>
  View Details →
</Link>
```

### Both CTAs Use Orange Rim
```css
.cta-orange-rim {
  border: 2px solid rgba(249, 115, 22, 0.4);
  transition: border-color .15s, box-shadow .15s;
}
.cta-orange-rim:hover {
  border-color: rgba(249, 115, 22, 1);
  box-shadow: 0 0 0 2px rgba(249, 115, 22, 1);
}
```

---

## Widget Structure Template

```tsx
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { WidgetInfoButton } from '../shared/WidgetInfoButton';

export function ExampleWidget() {
  return (
    <Card className="h-full !bg-[#1A1F2E] magenta-rimlight-hover overflow-hidden flex flex-col">
      {/* HEADER - Compact, consistent */}
      <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
        <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
          <WidgetInfoButton widgetId="your-widget-id" categoryColor="#F97316" />
          <IconComponent className="w-4 h-4 text-green-500" />
          <span>Widget Title</span>
        </div>
      </CardHeader>

      {/* CONTENT - Flex-1 fills remaining space */}
      <CardContent className="flex-1 overflow-hidden px-3 pb-3 pt-1">
        
        {/* SECONDARY CONTAINER - Wraps all content */}
        <div className="bg-[#252B3C] p-2 rounded-lg h-full flex gap-3 secondary-rimlight secondary-teal">
          
          {/* LEFT SIDE - Cover/Image */}
          <Link href="/target" className="shrink-0 h-full block">
            <div className="h-full aspect-[2/3] rounded overflow-hidden secondary-teal cursor-pointer">
              <img src={coverUrl} alt={title} className="w-full h-full object-cover" />
            </div>
          </Link>

          {/* RIGHT SIDE - Info + CTAs */}
          <div className="flex-1 flex flex-col min-w-0 gap-2">
            
            {/* TERTIARY BOX - Narrative/Main content */}
            <Link href="/target" className="flex-1 bg-[#1E2433] rounded-lg p-3 tertiary-orange flex flex-col cursor-pointer">
              <h3 className="text-xl text-foreground line-clamp-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '500' }}>
                Title
              </h3>
              <p className="text-base text-foreground/85 line-clamp-3" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                Description
              </p>
            </Link>

            {/* CTAs - Fixed pattern */}
            <div className="flex gap-2 shrink-0">
              <Link 
                href="/trade/id"
                className="flex-1 bg-blue-600 rounded px-3 py-2 flex items-center justify-center gap-1 text-white text-base cursor-pointer cta-orange-rim"
                style={{ fontFamily: 'Hind, sans-serif', fontWeight: '500', minHeight: '40px' }}
              >
                <DollarSign className="w-4 h-4" />
                <span>Trade</span>
              </Link>
              <Link 
                href="/view/id"
                className="flex-1 rounded px-3 py-2 flex items-center justify-center gap-1 text-white text-base cursor-pointer cta-orange-rim"
                style={{ fontFamily: 'Hind, sans-serif', fontWeight: '500', backgroundColor: '#8B7355', minHeight: '40px' }}
              >
                <span>View Details →</span>
              </Link>
            </div>

          </div>
        </div>
      </CardContent>
    </Card>
  );
}
```

---

## Key Classes Reference

### Widget Container (PRIMARY)
```css
.magenta-rimlight-hover {
  border: 3px solid rgba(255, 0, 200, 0.5);
}
.magenta-rimlight-hover:hover {
  box-shadow: 0 0 0 3px rgba(255, 0, 200, 1);
  border-color: rgba(255, 0, 200, 1);
}
```

### Inner Container (SECONDARY)
```css
.secondary-teal {
  border: 2px solid rgba(0, 210, 210, 0.4);
}
.secondary-teal:hover {
  box-shadow: 0 0 0 2px rgba(0, 210, 210, 1);
  border-color: rgba(0, 210, 210, 1);
}
```

### Narrative/Item Box (TERTIARY)
```css
.tertiary-orange {
  border: 2px solid rgba(249, 115, 22, 0.4);
}
.tertiary-orange:hover {
  border-color: rgba(249, 115, 22, 1);
  box-shadow: 0 0 0 2px rgba(249, 115, 22, 1);
}
```

### CTA Buttons
```css
.cta-orange-rim {
  border: 2px solid rgba(249, 115, 22, 0.4);
}
.cta-orange-rim:hover {
  border-color: rgba(249, 115, 22, 1);
  box-shadow: 0 0 0 2px rgba(249, 115, 22, 1);
}
```

---

## Background Color Hierarchy

| Layer | Color | Usage |
|-------|-------|-------|
| Card | #1A1F2E | Widget container background |
| Secondary Container | #252B3C | Inner wrapper background |
| Tertiary Box | #1E2433 | Narrative/content box background |

---

## Typography Rules

```css
/* Titles */
font-family: 'Hind, sans-serif';
font-weight: 500;
font-size: 16pt-20pt;

/* Body Text */
font-family: 'Hind, sans-serif';
font-weight: 300;
line-height: 1.5;

/* Labels/Small Text */
font-family: 'Hind, sans-serif';
font-weight: 400;
```

---

## Overflow Prevention

```jsx
// Card container
className="h-full overflow-hidden flex flex-col"

// Content area
className="flex-1 overflow-hidden"

// Text truncation
className="line-clamp-2" // for titles
className="line-clamp-3" // for descriptions
```

---

## WidgetInfoButton Placement

Always place the "?" button FIRST in the header, before the icon:
```jsx
<div className="flex items-center gap-2">
  <WidgetInfoButton widgetId="widget-id" categoryColor="#F97316" />
  <Icon className="w-4 h-4" />
  <span>Widget Title</span>
</div>
```
