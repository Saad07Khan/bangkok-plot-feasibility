import { expose } from 'comlink'
import { runTransferred } from './transfer'

expose({ run: runTransferred })
