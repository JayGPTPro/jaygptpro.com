#!/usr/bin/env python3
"""
Run this to regenerate all landing page variants from the master template.
Triggered automatically by GitHub Actions on every push to the template.
"""
import json, os, re

config = json.load(open('scripts/variants-config.json'))
template_path = config['template']
base_url = config['base_url']
template_link = config['template_link']   # flat $297, no coupon
coupon_link = config['coupon_link']       # $497, partner coupons work here

template = open(template_path).read()

# Fix relative image paths to absolute
for img in ['jay-photo.jpg', 'donna-avatar.jpg']:
    template = template.replace(f'src="{img}"', f'src="{base_url}{img}"')
template = template.replace('content="og-image.png"', f'content="{base_url}og-image.png"')
template = template.replace('href="og-image.png"', f'href="{base_url}og-image.png"')
# Testimonials folder: point all variants to the master's copy so we don't duplicate 16 images per variant
template = template.replace('src="testimonials/', f'src="{base_url}testimonials/')

for variant in config['variants']:
    slug = variant['slug']
    coupon = variant['coupon']
    label = variant['label']
    
    # A partner page sells through its own coupon, so sales can be traced. No coupon: same link as the template.
    # The template itself redirects to jaycademy.com since 30.12.2026. A page without a coupon does too. A partner page must not:
    # the new page has no partner coupon.
    content = template
    if coupon:
        template_plain = re.sub(r'<script id="jc-redirect">.*?</noscript>(<link rel="canonical"[^>]*>)?', '', template, flags=re.S)
        content = template_plain.replace(template_link, f'{coupon_link}?prefilled_promo_code={coupon}')
        if content == template_plain:
            raise SystemExit(f'template_link not found in the template, {slug} would lose its coupon')
    
    os.makedirs(slug, exist_ok=True)
    with open(f'{slug}/index.html', 'w') as f:
        f.write(content)
    print(f'  [{label}] -> /{slug}/  (coupon: {coupon})')

print(f'\nDone. {len(config["variants"])} variants generated.')
