<script lang="ts">
  import { onMount, onDestroy } from 'svelte'
  import React from 'react'
  import ReactDOM from 'react-dom/client'

  export let component: any
  export let props: any = {}

  let containerElement: HTMLDivElement | null = null
  let root: any = null

  onMount(() => {
    if (containerElement && component) {
      root = ReactDOM.createRoot(containerElement)
      root.render(React.createElement(component, props))
    }
  })

  onDestroy(() => {
    if (root) {
      root.unmount()
    }
  })

  $: {
    if (root && component) {
      root.render(React.createElement(component, props))
    }
  }
</script>

<div bind:this={containerElement} class="react-wrapper"></div>

<style>
  .react-wrapper {
    width: 100%;
    height: 100%;
  }
</style>
