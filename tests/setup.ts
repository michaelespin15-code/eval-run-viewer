import '@testing-library/jest-dom/vitest'
import { configure } from '@testing-library/react'

// A slow first render on a busy machine is not a failure.
configure({ asyncUtilTimeout: 5000 })
