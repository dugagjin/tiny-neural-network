import Layer from './layer';
import { errorIfInvalid, subtract } from './helpers';

export default class Network {
  private readonly layers: Layer[];
  private readonly inputs: number;
  private readonly outputs: number;

  /**
   * Create a neural network of an arbitrary architecture.
   * First number of the array is the number of inputs and last number
   * of the array is the number of outputs.
   * @param size architecture of neural network
   */
  constructor(size: number[], learningRate = 0.1) {
    this.layers = [];
    this.inputs = size[0]!;
    this.outputs = size[size.length - 1]!;
    for (let i = 0; i < size.length - 1; i++) {
      const layer = new Layer(size[i + 1]!, size[i]! + 1, learningRate);
      this.layers.push(layer);
    }
  }

  /**
   * Calculate the output of each neuron of each layer with
   * the actual weights.
   * @param input input values
   * @returns output values
   */
  public predict(input: number[]): number[] {
    errorIfInvalid('Input', input, this.inputs);
    return this.layers.reduce((inputArr, layer) => {
      inputArr = [1].concat(inputArr);
      return layer.predict(inputArr);
    }, input);
  }

  /**
   * Predict the output of an input and learn from the error.
   * @param input input values
   * @param expectation expected output values
   * @returns output values predicted before learning
   */
  public train(input: number[], expectation: number[]): number[] {
    errorIfInvalid('Expectation', expectation, this.outputs);
    const prediction = this.predict(input);
    this.learn(prediction, expectation);
    return prediction;
  }

  /**
   * Backpropagates the errors of each neuron of each layer.
   * Update the weights of each neuron in each layer according the error.
   * @deprecated use `train` instead. This always learns from the input of the
   * last `predict` call, even if `prediction` comes from an earlier one.
   * @param prediction output values of the last `predict` call
   * @param expectation expected output values
   */
  public learn(prediction: number[], expectation: number[]): void {
    errorIfInvalid('Prediction', prediction, this.outputs);
    errorIfInvalid('Expectation', expectation, this.outputs);
    const errors = subtract(prediction, expectation);
    this.layers
      .reverse()
      .reduce((error, layer) => layer.backPropagation(error), errors);
    this.layers.reverse().forEach((layer) => layer.update());
  }
}
