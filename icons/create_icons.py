#!/usr/bin/env python3
"""
Create placeholder icons for the browser extension
"""
from PIL import Image, ImageDraw, ImageFont
import os

def create_icon(size, filename):
    """Create a simple icon with the given size"""
    # Create a new image with a blue background
    img = Image.new('RGB', (size, size), '#007bff')
    draw = ImageDraw.Draw(img)
    
    # Draw a simple clipboard icon representation
    # Main clipboard body
    clipboard_width = size * 0.6
    clipboard_height = size * 0.7
    x1 = (size - clipboard_width) / 2
    y1 = size * 0.15
    x2 = x1 + clipboard_width
    y2 = y1 + clipboard_height
    
    # Draw clipboard background
    draw.rectangle([x1, y1, x2, y2], fill='white', outline='#333', width=2)
    
    # Draw clip at top
    clip_width = size * 0.3
    clip_height = size * 0.15
    clip_x1 = (size - clip_width) / 2
    clip_y1 = size * 0.05
    clip_x2 = clip_x1 + clip_width
    clip_y2 = clip_y1 + clip_height
    
    draw.rectangle([clip_x1, clip_y1, clip_x2, clip_y2], fill='#666', outline='#333', width=1)
    
    # Draw some lines to represent text
    line_width = clipboard_width * 0.6
    line_start_x = x1 + (clipboard_width - line_width) / 2
    
    for i in range(3):
        line_y = y1 + clipboard_height * 0.3 + i * (size * 0.08)
        draw.line([line_start_x, line_y, line_start_x + line_width, line_y], fill='#333', width=1)
    
    # Save the image
    img.save(filename, 'PNG')
    print(f"Created {filename} ({size}x{size})")

# Create icons in different sizes
sizes = [16, 32, 48, 128]

for size in sizes:
    filename = f"icons/icon-{size}.png"
    create_icon(size, filename)

print("All icons created successfully!")