// Canvas coordinates in pixels. All points are [x, y] and angles are radians.
function removeGreenScreen(image, threshold = 8, strength = 2.2) {
  const surface = document.createElement('canvas')
  surface.width = image.naturalWidth || image.width
  surface.height = image.naturalHeight || image.height
  const context = surface.getContext('2d')
  context.drawImage(image, 0, 0)
  const frame = context.getImageData(0, 0, surface.width, surface.height)
  const pixels = frame.data
  for (let i = 0; i < pixels.length; i += 4) {
    const limit = Math.max(pixels[i], pixels[i + 2])
    const spill = pixels[i + 1] - limit
    if (spill > threshold) {
      pixels[i + 3] *= Math.max(0, 1 - strength * spill / 255)
      pixels[i + 1] = limit
    }
  }
  context.putImageData(frame, 0, 0)
  return surface
}

function drawSprite(context, sprite, position, angle = 0, scaleX = 1, scaleY = scaleX) {
  const [x, y, width, height] = sprite.crop
  const [anchorX, anchorY] = sprite.anchor
  context.save()
  try {
    context.translate(...position)
    context.rotate(angle)
    context.scale(scaleX, scaleY)
    context.drawImage(sprite.image, x, y, width, height,
      x - anchorX, y - anchorY, width, height)
  } finally {
    context.restore()
  }
}

// The source segment points down from its anchor.
function drawSegment(context, sprite, start, end, widthScale = 1) {
  if (!(sprite.length > 0)) throw new RangeError('Expected a positive sprite length')
  const dx = end[0] - start[0]
  const dy = end[1] - start[1]
  drawSprite(context, sprite, start, Math.atan2(-dx, dy),
    widthScale, Math.hypot(dx, dy) / sprite.length)
}

// Clamp unreachable targets to keep both limb lengths constant.
function solveLimb(start, target, upper, lower, bend = 1) {
  if (!(upper > 0 && lower > 0)) throw new RangeError('Expected positive limb lengths')
  const dx = target[0] - start[0]
  const dy = target[1] - start[1]
  const distance = Math.hypot(dx, dy)
  const ux = distance ? dx / distance : 0
  const uy = distance ? dy / distance : 1
  const reach = Math.min(upper + lower, Math.max(distance, Math.abs(upper - lower)))
  const along = reach ? (upper ** 2 - lower ** 2 + reach ** 2) / (2 * reach) : 0
  const across = Math.sqrt(Math.max(0, upper ** 2 - along ** 2)) * (bend < 0 ? -1 : 1)
  return {
    joint: [start[0] + ux * along + uy * across, start[1] + uy * along - ux * across],
    end: [start[0] + ux * reach, start[1] + uy * reach]
  }
}

function sampleArc(start, end, height, progress) {
  const t = Math.max(0, Math.min(1, progress))
  return [
    start[0] + (end[0] - start[0]) * t,
    start[1] + (end[1] - start[1]) * t - 4 * height * t * (1 - t)
  ]
}
