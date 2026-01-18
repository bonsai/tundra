declare module 'hydra-synth' {
  export interface HydraSynthOptions {
    canvas?: HTMLCanvasElement
    detectAudio?: boolean
    enableStreamCapture?: boolean
    width?: number
    height?: number
    makeGlobal?: boolean
  }

  export default class HydraRenderer {
    constructor(options?: HydraSynthOptions)
    eval(code: string): void
    hush(): void
  }
}
