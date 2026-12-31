import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm'

export { THREE }

// The plugin loads the MToon materials and expressions declared by the avatar.
export async function loadAvatar(scene, url) {
  const loader = new GLTFLoader()
  loader.register(parser => new VRMLoaderPlugin(parser))
  const model = await loader.loadAsync(url)
  const avatar = model.userData.vrm
  if (!avatar?.humanoid) throw new Error('Expected a humanoid VRM model')
  VRMUtils.rotateVRM0(avatar)
  scene.add(avatar.scene)
  return avatar
}

export function getJointPosition(avatar, name) {
  const bone = avatar.humanoid.getNormalizedBoneNode(name)
  if (!bone) throw new Error('Missing joint: ' + name)
  return bone.getWorldPosition(new THREE.Vector3())
}

function pinJoint(avatar, name, position) {
  const hips = avatar.humanoid.getNormalizedBoneNode('hips')
  const current = getJointPosition(avatar, name)
  const target = hips.parent.worldToLocal(position.clone())
  hips.position.add(target.sub(hips.parent.worldToLocal(current)))
}

// Each pose is absolute relative to the normalized rest pose, in radians.
export function applyPose(avatar, secondsElapsed, { joints = {}, expressions = {}, pin } = {}) {
  avatar.humanoid.resetNormalizedPose()
  for (const [name, angles] of Object.entries(joints)) {
    avatar.humanoid.getNormalizedBoneNode(name)?.rotation.set(...angles)
  }
  if (pin) pinJoint(avatar, pin.name, pin.position)
  avatar.expressionManager?.resetValues()
  for (const [name, value] of Object.entries(expressions)) {
    avatar.expressionManager?.setValue(name, THREE.MathUtils.clamp(value, 0, 1))
  }
  avatar.update(secondsElapsed)
  avatar.scene.updateMatrixWorld(true)
}

export function getBalancePose(time, lift, rest = 0) {
  const wave = Math.sin(time * 4.7)
  const joints = {
    spine: [-0.09 + 0.18 * lift, -0.12 * lift, -0.09 * (1 - rest)],
    chest: [-0.04, 0.12 * wave, -0.04 * wave]
  }
  for (const [side, sign] of [['left', 1], ['right', -1]]) {
    joints[side + 'UpperArm'] = [-0.06, sign * 0.32 * wave, sign * (1.22 - 0.52 * lift + 0.1 * wave)]
    joints[side + 'LowerArm'] = [0, -sign * (0.47 + 0.2 * wave), -sign * 0.12]
  }
  return joints
}

export function getGazePose(pitch, yaw) {
  return {
    neck: [pitch * 0.3, yaw * 0.3, 0],
    head: [pitch * 0.7, yaw * 0.7, 0]
  }
}

// Negative time winds up, zero is contact, positive time follows through.
export function getKickPose(secondsFromContact, side = 'right', power = 1) {
  if (!['left', 'right'].includes(side)) throw new Error('Expected left or right')
  const direction = side === 'right' ? 1 : -1
  const lift = Math.exp(-(((secondsFromContact - 0.05) / 0.22) ** 2))
  const wind = Math.exp(-(((secondsFromContact + 0.21) / 0.175) ** 2))
  return {
    [side + 'UpperLeg']: [0.18 + 0.86 * lift * power + 0.23 * wind, 0, direction * 0.08],
    [side + 'LowerLeg']: [-0.29 - 0.14 * lift - 0.72 * wind, 0, 0],
    [side + 'Foot']: [0.08 - 0.41 * lift - 0.23 * wind, 0, 0]
  }
}
