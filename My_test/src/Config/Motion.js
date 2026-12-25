export function reduced (scene) {
  try {
    const model = scene && scene.registry ? scene.registry.get('model') : null
    if (model && typeof model.reducedMotion === 'boolean') {
      return model.reducedMotion
    }
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    }
  } catch (_) {
    // Fallback safely.
  }
  return false
}

export function popIn (scene, target, delay = 0, duration = 320) {
  if (!scene || !target) return null
  const finalScaleX = target.scaleX || 1
  const finalScaleY = target.scaleY || 1
  const finalAlpha = target.alpha === undefined ? 1 : target.alpha

  if (reduced(scene)) {
    target.setAlpha(finalAlpha)
    target.setScale(finalScaleX, finalScaleY)
    return null
  }

  target.setAlpha(0)
  target.setScale(finalScaleX * 0.78, finalScaleY * 0.78)

  return scene.tweens.add({
    targets: target,
    alpha: finalAlpha,
    scaleX: finalScaleX,
    scaleY: finalScaleY,
    duration,
    delay,
    ease: 'Back.Out'
  })
}

export function stagger (scene, targets, stepDelay = 70, baseDelay = 0) {
  if (!scene || !Array.isArray(targets)) return []
  return targets
    .filter(Boolean)
    .map((target, index) => popIn(scene, target, baseDelay + index * stepDelay))
}

export function squash (scene, target, sx = 1.2, sy = 0.8, duration = 140) {
  if (!scene || !target || reduced(scene)) return null

  const baseX = target.getData && target.getData('_baseScaleX')
  const baseY = target.getData && target.getData('_baseScaleY')
  const restX = typeof baseX === 'number' ? baseX : (target.scaleX || 1)
  const restY = typeof baseY === 'number' ? baseY : (target.scaleY || 1)

  if (target.setData && typeof baseX !== 'number') {
    target.setData('_baseScaleX', restX)
    target.setData('_baseScaleY', restY)
  }

  scene.tweens.killTweensOf(target)
  target.setScale(restX * sx, restY * sy)

  return scene.tweens.add({
    targets: target,
    scaleX: restX,
    scaleY: restY,
    duration,
    ease: 'Back.Out'
  })
}

export function shake (scene, intensity = 0.008, duration = 120) {
  if (!scene || !scene.cameras || !scene.cameras.main || reduced(scene)) return
  scene.cameras.main.shake(duration, intensity)
}

export function fadeToScene (scene, key, data = {}, duration = 180) {
  if (!scene || !scene.scene) return
  if (scene._isTransitioning) return
  scene._isTransitioning = true

  const finish = () => {
    scene._isTransitioning = false
    scene.scene.start(key, data)
  }

  if (reduced(scene) || !scene.cameras || !scene.cameras.main) {
    finish()
    return
  }

  const cam = scene.cameras.main
  cam.once('camerafadeoutcomplete', finish)
  cam.fadeOut(duration, 10, 18, 36)
}

export function pulse (scene, target, scale = 1.06, duration = 900) {
  if (!scene || !target || reduced(scene)) return null
  const baseX = target.scaleX || 1
  const baseY = target.scaleY || 1

  return scene.tweens.add({
    targets: target,
    scaleX: baseX * scale,
    scaleY: baseY * scale,
    duration,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.InOut'
  })
}

const Motion = {
  reduced,
  popIn,
  stagger,
  squash,
  shake,
  fadeToScene,
  pulse
}

export default Motion
