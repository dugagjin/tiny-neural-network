import Layer from './layer';
import { errorIfInvalid, subtract } from './helpers';

export default class Network {
  private readonly layers: Layer[];
  private readonly inputs: number;
  private readonly outputs: number;
  private readonly inputRange: [min: number, max: number];

  /**
   * Create a neural network of an arbitrary architecture.
   * First number of the array is the number of inputs and last number
   * of the array is the number of outputs.
   * @param size architecture of neural network
   * @param learningRate how fast it learns (default = 0.1)
   * @param inputRange lowest and highest input value (default = [0, 1]).
   * Inputs are scaled from this range to values between 0 and 1.
   */
  constructor(
    size: number[],
    learningRate = 0.1,
    inputRange: [min: number, max: number] = [0, 1],
  ) {
    errorIfInvalid('Input range', inputRange, 2);
    if (inputRange[0] >= inputRange[1]) {
      throw new Error('Input range must go from the lowest to highest value.');
    }
    this.inputRange = [...inputRange];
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
    const [min, max] = this.inputRange;
    const scaled = input.map((value) => (value - min) / (max - min));
    return this.layers.reduce((inputArr, layer) => {
      inputArr = [1].concat(inputArr);
      return layer.predict(inputArr);
    }, scaled);
  }

  /**
   * Predict the output of an input and learn from the error.
   * Throws when an input is outside the input range, because large values
   * silently stop the network from learning.
   * @param input input values
   * @param expectation expected output values
   * @returns output values predicted before learning
   */
  public train(input: number[], expectation: number[]): number[] {
    errorIfInvalid('Expectation', expectation, this.outputs);
    const prediction = this.predict(input);
    const [min, max] = this.inputRange;
    if (input.some((value) => value < min || value > max)) {
      throw new Error(
        `Input must be between ${min} and ${max}, see the inputRange argument.`,
      );
    }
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
