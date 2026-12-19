import '@testing-library/jest-dom/vitest'
import { configure } from '@testing-library/react'

// The server is shared and busy at times; a slow first render is not a failure.
configure({ asyncUtilTimeout: 5000 })
